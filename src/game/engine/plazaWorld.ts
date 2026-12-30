import * as THREE from 'three';
import { disposeOwnedObject, isSharedTexture, markSharedMaterial, markSharedTexture } from './assetCache';
import { getRegionalClimate, getSafeOutdoorAnchor } from '../rules';
import type { EraDefinition, VenueTheme } from '../types';
import { createFoodStallMesh } from './glbExpansion';
import { attachVenueLandmarkGlb } from './glbLandmarks';
import { applyFloorVariation } from './colonialPlaza';
import { getCobblePhotoTextures, getRoofPhotoTextures, withRepeat } from './photoTextures';
import {
  getBarkPbrTextures,
  getConcretePlasterPbrTextures,
  getRockPbrTextures,
  getTerrainPbrTextures,
} from './pbrProceduralTextures';
import { createSurroundings } from './surroundings';
import { createCondor, createFrigatebird, createLlama, createSeagull, type AnimalRig } from './fauna';
import { createRockMesh } from './flora';
import { windUniform } from './natureGeometry';
import { buildCoastAmazonVenue } from './venues/venueBuildersCoastAmazon';
import { buildSierraVenue } from './venues/venueBuildersSierra';
import { buildSportsVenue } from './venues/venueBuildersSports';
import type { VenueBuildContext } from './venues/venueContext';
import {
  createAsphaltTextures,
  createColonialStuccoTextures,
  createComicSignTexture,
  createEarthTextures,
  createEcuadorFlagTexture,
  createGrassTextures,
  createPlazaCobbleTextures,
  createSkyDomeTexture,
  createTerracottaRoofTextures,
  createWaterBumpTexture,
  createWoodTextures,
} from './textures';

export interface PlazaWorldHandles {
  group: THREE.Group;
  beaconLight: THREE.PointLight;
  updateEraVisuals: (era: EraDefinition, maxAnisotropy: number) => void;
  updateAmbient: (elapsed: number, isBlackoutDark: boolean, isRaining?: boolean, isCelebrating?: boolean) => void;
  setStadiumGoalScored: (scored: boolean, maxAnisotropy: number) => void;
  /** Accesibilidad: sirenas y luces de apagón fijas en vez de parpadear. */
  setReduceFlashes: (reduce: boolean) => void;
  buildVenueDecor: (era: EraDefinition, maxAnisotropy: number) => VenueDecor;
  setOpenWorld: (center: THREE.Vector3 | null) => void;
}

export interface VenueDecor {
  group: THREE.Group;
  floorGeometry: THREE.BufferGeometry;
  floorMaterial: THREE.Material;
  curbGeometry: THREE.BufferGeometry;
  curbMaterial: THREE.Material;
  textures: THREE.Texture[];
  animate: (elapsed: number) => void;
}

export function releaseGpuBuffers(root: THREE.Object3D): void {
  disposeOwnedObject(root);
}

const MIN_SHADOW_RADIUS = 0.15;
const _shadowScale = new THREE.Vector3();

function skipSmallShadows(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.castShadow || (mesh as THREE.InstancedMesh).isInstancedMesh) return;
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    mesh.getWorldScale(_shadowScale);
    const scale = Math.max(Math.abs(_shadowScale.x), Math.abs(_shadowScale.y), Math.abs(_shadowScale.z));
    if (mesh.geometry.boundingSphere!.radius * scale < MIN_SHADOW_RADIUS) mesh.castShadow = false;
  });
}

export function buildPlazaWorld(
  scene: THREE.Scene,
  maxAnisotropy: number,
): PlazaWorldHandles {
  const group = new THREE.Group();
  scene.add(group);

  // Pre-build high-fidelity procedural PBR texture pairs ONCE
  const cobble = createPlazaCobbleTextures(maxAnisotropy);
  const asphalt = createAsphaltTextures(maxAnisotropy);
  const grassFieldTex = createGrassTextures('#357842', '#4c9455', maxAnisotropy);
  const grassOuterTex = createGrassTextures('#47683e', '#5d7e52', maxAnisotropy);
  const earthTex = createEarthTextures(maxAnisotropy);
  const carondeletStucco = createColonialStuccoTextures('#ebe2ce', maxAnisotropy);
  const warmStucco = createColonialStuccoTextures('#dfcaa4', maxAnisotropy);
  const terracottaTex = createTerracottaRoofTextures(maxAnisotropy);
  const woodTex = createWoodTextures(maxAnisotropy);
  const waterBump = createWaterBumpTexture(maxAnisotropy);
  const flagTex = createEcuadorFlagTexture(maxAnisotropy);

  // Photo-scanned Poly Haven sets for the cobbles and roof tiles (procedural ones stay
  // as the fallback used by other surfaces). Floor plane is 52 × 42 m.
  void cobble;
  const cobblePhoto = withRepeat(getCobblePhotoTextures(maxAnisotropy), 52 / 2.4, 42 / 2.4);
  const roofPhotoBase = getRoofPhotoTextures(maxAnisotropy);
  const roofPhoto = withRepeat(roofPhotoBase, 14, 2);
  const terrainPbr = getTerrainPbrTextures();
  const plasterPbr = getConcretePlasterPbrTextures();
  const rockPbr = getRockPbrTextures();
  const barkPbr = getBarkPbrTextures();

  const mats = {
    cobble: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: cobblePhoto.map,
      normalMap: cobblePhoto.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.86,
      metalness: 0.0,
    }),
    asphalt: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: asphalt.map,
      ...(plasterPbr ? { normalMap: plasterPbr.normalMap, normalScale: new THREE.Vector2(0.7, 0.7), roughnessMap: plasterPbr.roughnessMap } : {}),
      roughness: 0.76,
      metalness: 0.1,
      envMapIntensity: 0.75,
    }),
    earthJungle: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: earthTex.map,
      ...(terrainPbr ? { normalMap: terrainPbr.normalMap, normalScale: new THREE.Vector2(0.95, 0.95), roughnessMap: terrainPbr.roughnessMap } : {}),
      roughness: 0.94,
    }),
    grassField: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: grassFieldTex.map,
      ...(terrainPbr ? { normalMap: terrainPbr.normalMap, normalScale: new THREE.Vector2(0.85, 0.85), roughnessMap: terrainPbr.roughnessMap } : {}),
      roughness: 0.9,
    }),
    grassOuter: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: grassOuterTex.map,
      ...(terrainPbr ? { normalMap: terrainPbr.normalMap, normalScale: new THREE.Vector2(0.85, 0.85), roughnessMap: terrainPbr.roughnessMap } : {}),
      roughness: 0.94,
    }),
    water: new THREE.MeshStandardMaterial({
      color: 0x135a7a,
      roughness: 0.12,
      metalness: 0.65,
      envMapIntensity: 1.4,
    }),
    stucco: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: carondeletStucco.map,
      ...(plasterPbr ? { normalMap: plasterPbr.normalMap, normalScale: new THREE.Vector2(0.8, 0.8), roughnessMap: plasterPbr.roughnessMap } : {}),
      roughness: 0.84,
    }),
    warmStucco: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: warmStucco.map,
      ...(plasterPbr ? { normalMap: plasterPbr.normalMap, normalScale: new THREE.Vector2(0.8, 0.8), roughnessMap: plasterPbr.roughnessMap } : {}),
      roughness: 0.85,
    }),
    terracotta: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roofPhoto.map,
      normalMap: roofPhoto.normalMap,
      roughness: 0.8,
    }),
    wood: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: woodTex.map,
      ...(barkPbr ? { normalMap: barkPbr.normalMap, normalScale: new THREE.Vector2(0.85, 0.85), roughnessMap: barkPbr.roughnessMap } : {}),
      roughness: 0.82,
    }),
    iron: new THREE.MeshStandardMaterial({ color: 0x1f2430, roughness: 0.36, metalness: 0.78 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x6b7b8f, roughness: 0.32, metalness: 0.76 }),
    stone: new THREE.MeshStandardMaterial({
      color: 0xd9d0bf,
      map: carondeletStucco.map,
      ...(rockPbr ? { normalMap: rockPbr.normalMap, normalScale: new THREE.Vector2(0.95, 0.95), roughnessMap: rockPbr.roughnessMap } : {}),
      roughness: 0.84,
    }),
    snow: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.75, metalness: 0.04 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xe6b82e, roughness: 0.24, metalness: 0.82 }),
    red: new THREE.MeshStandardMaterial({ color: 0xb92828, roughness: 0.55 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.52 }),
    hospitalWhite: new THREE.MeshStandardMaterial({ color: 0xeef2f6, roughness: 0.68 }),
    windowGlass: new THREE.MeshStandardMaterial({
      color: 0x15253d,
      roughness: 0.08,
      metalness: 0.78,
      envMapIntensity: 1.25,
    }),
    warmWindowGlow: new THREE.MeshStandardMaterial({
      color: 0xfde6b8,
      emissive: 0xd99b43,
      emissiveIntensity: 0.28,
      roughness: 0.2,
      metalness: 0.3,
    }),
    stageDark: new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.52, metalness: 0.38 }),
    purple: new THREE.MeshStandardMaterial({ color: 0x6d28d9, roughness: 0.52 }),
    orange: new THREE.MeshStandardMaterial({ color: 0xd9581a, roughness: 0.58 }),
    whiteLine: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 }),
    lampGlow: new THREE.MeshStandardMaterial({
      color: 0xfff3c4,
      emissive: 0xffc857,
      emissiveIntensity: 0.75,
      roughness: 0.22,
    }),
    sirenRed: new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.4,
    }),
    sirenBlue: new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x3b82f6,
      emissiveIntensity: 1.4,
    }),
    flag: new THREE.MeshStandardMaterial({
      map: flagTex,
      roughness: 0.58,
      side: THREE.DoubleSide,
    }),
    fireGlow: new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xf97316,
      emissiveIntensity: 1.35,
    }),
  };

  // Protect shared plaza materials and textures from disposal when venues switch or unmount
  const tagSharedTex = (tex: THREE.Texture | null | undefined): void => {
    markSharedTexture(tex);
  };
  const tagSharedPair = (pair: { map?: THREE.Texture | null; bumpMap?: THREE.Texture | null; normalMap?: THREE.Texture | null }): void => {
    tagSharedTex(pair.map);
    tagSharedTex(pair.bumpMap);
    tagSharedTex(pair.normalMap);
  };
  [
    cobble,
    asphalt,
    grassFieldTex,
    grassOuterTex,
    earthTex,
    carondeletStucco,
    warmStucco,
    terracottaTex,
    woodTex,
    cobblePhoto,
    roofPhotoBase,
    roofPhoto,
  ].forEach(tagSharedPair);
  tagSharedTex(waterBump);
  tagSharedTex(flagTex);
  for (const mat of Object.values(mats)) {
    markSharedMaterial(mat);
  }

  // The cobble scan is a dark, muddy grey-brown: lift it toward sunlit andesite.
  mats.cobble.color.setRGB(1.2, 1.18, 1.16);

  // Atmospheric Procedural Sky Dome (replaces flat single-color sky)
  const skyDomeMat = new THREE.MeshBasicMaterial({
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(165, 24, 16), skyDomeMat);
  group.add(skyDome);
  let activeSkyTex: THREE.CanvasTexture | null = null;

  // Vast Horizon Ground extending cleanly into fog
  const outerGround = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), mats.grassOuter);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.06;
  group.add(outerGround);

  // Living surroundings (Quito's valley, Guayaquil's riverside, páramo…) per venue region
  const surroundings = createSurroundings(group);

  // Subtle Curb Border around Main Arena Floor (top at y = -0.02, strictly below plazaFloor at y = 0)
  const plazaCurb = new THREE.Mesh(new THREE.BoxGeometry(53.4, 0.16, 43.4), mats.stone);
  plazaCurb.geometry.userData.sharedAsset = true;
  plazaCurb.position.set(0, -0.1, 5);
  plazaCurb.receiveShadow = true;
  group.add(plazaCurb);

  // Main Playable Arena Floor
  const plazaFloorGeo = new THREE.PlaneGeometry(52, 42, 52, 42);
  plazaFloorGeo.userData.sharedAsset = true;
  applyFloorVariation(plazaFloorGeo, 26, 21);
  const plazaFloor: THREE.Mesh<THREE.PlaneGeometry, THREE.Material> = new THREE.Mesh(plazaFloorGeo, mats.cobble);
  plazaFloor.rotation.x = -Math.PI / 2;
  plazaFloor.position.set(0, 0, 5);
  plazaFloor.receiveShadow = true;
  group.add(plazaFloor);

  // The plaza floor carries vertex colours (macro variation + edge AO); it needs its own
  // copy of each floor material with vertexColors on, since meshes without a colour
  // attribute would render black with the shared one.
  const floorVariants = new WeakMap<THREE.Material, THREE.Material>();
  const floorVariant = (m: THREE.Material): THREE.Material => {
    if (!(m instanceof THREE.MeshStandardMaterial)) return m;
    let v = floorVariants.get(m);
    if (!v) {
      const c = m.clone();
      c.vertexColors = true;
      markSharedMaterial(c);
      floorVariants.set(m, c);
      v = c;
    }
    return v;
  };

  // Dynamic Venue Group
  const venueGroup = new THREE.Group();
  group.add(venueGroup);

  const beaconLight = new THREE.PointLight(0xffb703, 0, 36, 1.4);
  beaconLight.position.set(0, 8, 2);
  group.add(beaconLight);

  // Soft Volumetric-Style Drifting Clouds (single InstancedMesh, ultra-lightweight!)
  const cloudCount = 18;
  const cloudGeo = new THREE.DodecahedronGeometry(1, 2);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0.0,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const cloudsMesh = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudCount);
  const cloudDummy = new THREE.Object3D();
  const cloudSeeds = Array.from({ length: cloudCount }, (_, i) => ({
    x: ((i * 37) % 190) - 95,
    y: 28 + (i % 5) * 4.5,
    z: -45 - (i % 4) * 24 + (i > 11 ? 115 : 0),
    sx: 6.5 + (i % 4) * 3.2,
    sy: 2.1 + (i % 3) * 0.8,
    sz: 4.2 + (i % 3) * 1.8,
    spd: 0.35 + (i % 4) * 0.14,
  }));
  group.add(cloudsMesh);

  // Atmospheric Rain Streaks (shown smoothly during dynamic rain events!)
  const rainCount = 260;
  const rainPositions = new Float32Array(rainCount * 6);
  for (let i = 0; i < rainCount; i++) {
    const rx = (Math.random() - 0.5) * 56;
    const ry = Math.random() * 20;
    const rz = (Math.random() - 0.5) * 52 + 4;
    rainPositions[i * 6] = rx;
    rainPositions[i * 6 + 1] = ry;
    rainPositions[i * 6 + 2] = rz;
    rainPositions[i * 6 + 3] = rx - 0.18;
    rainPositions[i * 6 + 4] = ry - 0.95;
    rainPositions[i * 6 + 5] = rz;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xcbe8ff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.visible = false;
  group.add(rainLines);

  let activeFlagMesh: THREE.Mesh | null = null;
  let activeWaterMesh: THREE.Mesh | null = null;
  let activeSignTextures: THREE.CanvasTexture[] = [];
  let sirenLights: THREE.Mesh[] = [];
  let flickeringFlames: THREE.Mesh[] = [];
  let reduceFlashes = false;
  let climateBirds: Array<{
    mesh: THREE.Group;
    radius: number;
    height: number;
    speed: number;
    phase: number;
    flapRate: number;
    flapAmp: number;
  }> = [];
  let ambientAnimals: Array<(elapsed: number) => void> = [];
  let climateFireflies: Array<{ mesh: THREE.Mesh; bx: number; by: number; bz: number; phase: number }> = [];
  let stadiumCrowd: THREE.InstancedMesh | null = null;
  let stadiumCrowdHeads: THREE.InstancedMesh | null = null;
  let stadiumCrowdBase: Array<{ x: number; y: number; z: number; phase: number }> = [];
  let stadiumScoreMesh: THREE.Mesh | null = null;
  let currentVenue: VenueTheme | null = null;
  let decorOnly = false;

  const clearVenue = () => {
    releaseGpuBuffers(venueGroup);
    while (venueGroup.children.length > 0) {
      venueGroup.remove(venueGroup.children[0]);
    }
    for (const tex of activeSignTextures) {
      if (!isSharedTexture(tex)) tex.dispose();
    }
    activeSignTextures = [];
    activeFlagMesh = null;
    activeWaterMesh = null;
    sirenLights = [];
    flickeringFlames = [];
    climateBirds = [];
    ambientAnimals = [];
    climateFireflies = [];
    stadiumCrowd = null;
    stadiumCrowdHeads = null;
    stadiumCrowdBase = [];
    stadiumScoreMesh = null;
  };

  const addAmbient = (rig: AnimalRig, x: number, y: number, z: number, rotY: number) => {
    rig.root.position.set(x, y, z);
    rig.root.rotation.y = rotY;
    rig.root.userData.dynamic = true;
    venueGroup.add(rig.root);
    ambientAnimals.push(rig.update);
  };

  const addSignboard = (
    top: string,
    bottom: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rotY = 0,
    aniso = 4,
  ) => {
    const tex = createComicSignTexture(top, bottom, '#141a26', '#f4c430', aniso);
    activeSignTextures.push(tex);
    const backing = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.22, h + 0.22, 0.16),
      mats.iron,
    );
    backing.position.set(x, y, z - 0.1);
    backing.rotation.y = rotY;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: tex }),
    );
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    backing.userData.isSignboard = true;
    mesh.userData.isSignboard = true;
    venueGroup.add(backing, mesh);
  };

  const addFlagPole = (x: number, y: number, z: number, height = 4.8) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, height, 10), mats.gold);
    pole.position.set(x, y + height / 2, z);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mats.gold);
    finial.position.set(x, y + height + 0.12, z);
    venueGroup.add(pole, finial);

    const flagGeo = new THREE.PlaneGeometry(3.2, 1.95, 10, 5);
    const flagMesh = new THREE.Mesh(flagGeo, mats.flag);
    flagMesh.position.set(x + 1.62, y + height - 1.0, z);
    venueGroup.add(flagMesh);
    activeFlagMesh = flagMesh;
  };

  // Multi-part realistic wrought-iron street lamps (pedestal + fluted shaft + bracket + glass lantern)
  const addInstancedLamps = (coords: Array<[number, number]>) => {
    if (coords.length === 0) return;
    const baseGeo = new THREE.CylinderGeometry(0.2, 0.28, 0.7, 8);
    const postGeo = new THREE.CylinderGeometry(0.065, 0.11, 3.8, 8);
    const capGeo = new THREE.ConeGeometry(0.32, 0.26, 8);
    const globeGeo = new THREE.CylinderGeometry(0.22, 0.18, 0.44, 8);
    const bases = new THREE.InstancedMesh(baseGeo, mats.iron, coords.length);
    const posts = new THREE.InstancedMesh(postGeo, mats.iron, coords.length);
    const globes = new THREE.InstancedMesh(globeGeo, mats.lampGlow, coords.length);
    const caps = new THREE.InstancedMesh(capGeo, mats.iron, coords.length);
    const dummy = new THREE.Object3D();
    coords.forEach(([x, z], idx) => {
      dummy.position.set(x, 0.35, z);
      dummy.updateMatrix();
      bases.setMatrixAt(idx, dummy.matrix);
      dummy.position.set(x, 2.25, z);
      dummy.updateMatrix();
      posts.setMatrixAt(idx, dummy.matrix);
      dummy.position.set(x, 4.3, z);
      dummy.updateMatrix();
      globes.setMatrixAt(idx, dummy.matrix);
      dummy.position.set(x, 4.62, z);
      dummy.updateMatrix();
      caps.setMatrixAt(idx, dummy.matrix);
    });
    [bases, posts, globes, caps].forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
      venueGroup.add(m);
    });
  };

  // Sculpted Andean Mountain Silhouette Ring with Snow-Capped Volcanoes (Pichincha / Cotopaxi)
  const addAndeanBackdrop = (colorHex = 0x56718a, panecillo = false) => {
    const farMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.94 });
    const ridgeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorHex).multiplyScalar(0.84),
      roughness: 0.95,
    });
    const peaks = [
      { x: -72, z: -64, r: 42, h: 28, snow: false },
      { x: -34, z: -72, r: 38, h: 36, snow: true },
      { x: 8, z: -80, r: 44, h: 42, snow: true },
      { x: 50, z: -68, r: 40, h: 31, snow: false },
      { x: 86, z: -56, r: 42, h: 26, snow: false },
      { x: -88, z: -22, r: 34, h: 22, snow: false },
      { x: 88, z: -20, r: 34, h: 23, snow: false },
    ];
    peaks.forEach((p, idx) => {
      // Stand each peak on the surrounding hills instead of burying it
      const lift = surroundings.liftFor(p.x, p.z, p.r * 1.2);
      const m = new THREE.Mesh(
        new THREE.ConeGeometry(p.r, p.h, 18),
        idx % 2 === 0 ? farMat : ridgeMat,
      );
      m.position.set(p.x, p.h * 0.45 - 3 + lift, p.z);
      m.rotation.y = idx * 0.7;
      m.scale.set(1.45, 0.92, 0.9);
      venueGroup.add(m);

      // Secondary shoulder ridge for natural Andean mountain silhouette
      const shoulder = new THREE.Mesh(
        new THREE.ConeGeometry(p.r * 0.72, p.h * 0.68, 14),
        ridgeMat,
      );
      shoulder.position.set(p.x + (idx % 2 === 0 ? 12 : -12), p.h * 0.3 - 3 + lift, p.z + 5);
      shoulder.scale.set(1.3, 0.85, 0.85);
      venueGroup.add(shoulder);

      if (p.snow) {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(p.r * 0.32, p.h * 0.32, 18), mats.snow);
        cap.position.set(p.x, p.h * 0.76 - 3 + lift, p.z);
        cap.rotation.y = idx * 0.7;
        cap.scale.set(1.45, 0.92, 0.9);
        venueGroup.add(cap);
      }
    });

    if (panecillo) {
      const pLift = surroundings.liftFor(-16, -42, 18);
      const hill = new THREE.Mesh(
        new THREE.ConeGeometry(18, 13.5, 14),
        new THREE.MeshStandardMaterial({ color: 0x456b4d, roughness: 0.92 }),
      );
      hill.position.set(-16, 5.8 + pLift, -42);
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.7, 3.6, 10), mats.stone);
      ped.position.set(-16, 13.2 + pLift, -42);
      const statue = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.8, 8), mats.steel);
      statue.position.set(-16, 16.0 + pLift, -42);
      venueGroup.add(hill, ped, statue);
    }
  };

  // Realistic Recessed Framed Window Helper
  const addWindowBay = (x: number, y: number, z: number, warmLit = false) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.78, 2.48, 0.22), mats.wood);
    frame.position.set(x, y, z);
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 2.12, 0.26),
      warmLit ? mats.warmWindowGlow : mats.windowGlass,
    );
    glass.position.set(x, y, z + 0.02);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.18, 0.38), mats.stone);
    sill.position.set(x, y - 1.28, z + 0.1);
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.12, 0.28), mats.wood);
    mullion.position.set(x, y, z + 0.03);
    venueGroup.add(frame, glass, sill, mullion);
  };

  const addPoliceCar = (x: number, z: number, rotY: number) => {
    const car = new THREE.Group();
    car.position.set(x, 0, z);
    car.rotation.y = rotY;
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.9, 2.0), mats.hospitalWhite);
    body.position.y = 0.72;
    body.castShadow = true;
    const bumperF = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 2.04), mats.iron);
    bumperF.position.set(2.15, 0.46, 0);
    const bumperR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 2.04), mats.iron);
    bumperR.position.set(-2.15, 0.46, 0);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.34, 0.24, 2.04), mats.blue);
    stripe.position.y = 0.72;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.76, 1.76), mats.windowGlass);
    cabin.position.set(-0.1, 1.48, 0);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 1.72), mats.hospitalWhite);
    roof.position.set(-0.1, 1.88, 0);
    const barR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.56), mats.sirenRed);
    barR.position.set(-0.1, 2.0, 0.34);
    const barB = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.56), mats.sirenBlue);
    barB.position.set(-0.1, 2.0, -0.34);
    sirenLights.push(barR, barB);
    car.add(body, bumperF, bumperR, stripe, cabin, roof, barR, barB);
    const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 12);
    const hubGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.3, 10);
    [[-1.3, 0.98], [1.3, 0.98], [-1.3, -0.98], [1.3, -0.98]].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(wheelGeo, mats.iron);
      w.rotation.x = Math.PI / 2;
      w.position.set(wx, 0.38, wz);
      const hub = new THREE.Mesh(hubGeo, mats.steel);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(wx, 0.38, wz);
      car.add(w, hub);
    });
    venueGroup.add(car);
  };

  const addCentralMonolith = (colorMat: THREE.Material, crownHex = 0xe6b82e) => {
    const baseStep = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.55, 0.45, 12), mats.stone);
    baseStep.position.set(0, 0.22, 11.5);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.75, 1.35, 10), mats.stone);
    ped.position.set(0, 1.1, 11.5);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.85, 6.2, 14), colorMat);
    col.position.set(0, 4.8, 11.5);
    col.castShadow = true;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.72, 0.5, 12), mats.stone);
    cap.position.set(0, 8.0, 11.5);
    const top = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.85, 1),
      new THREE.MeshStandardMaterial({
        color: crownHex,
        emissive: crownHex,
        emissiveIntensity: 0.32,
        metalness: 0.72,
        roughness: 0.22,
      }),
    );
    top.position.set(0, 8.95, 11.5);
    venueGroup.add(baseStep, ped, col, cap, top);
  };

  const addFlamePile = (x: number, z: number) => {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 0.36, 10), mats.iron);
    base.position.set(x, 0.18, z);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.65, 9), mats.fireGlow);
    flame.position.set(x, 1.08, z);
    flickeringFlames.push(flame);
    venueGroup.add(base, flame);
  };

  // =========================================================================
  // 15 DISTINCT, REALISTIC 3D ECUADORIAN VENUES
  // =========================================================================
  const buildVenue = (era: EraDefinition, aniso: number) => {
    clearVenue();
    const v = era.venue;
    currentVenue = v;
    if (!decorOnly) surroundings.setVenue(v);

    const venueCtx: VenueBuildContext = {
      aniso,
      decorOnly,
      venueGroup,
      plazaFloor,
      mats,
      roofPhotoBase,
      carondeletStucco,
      earthTex,
      asphalt,
      waterBump,
      surroundings,
      sirenLights,
      flickeringFlames,
      ambientAnimals,
      activeSignTextures,
      stadiumCrowdBase,
      setActiveWaterMesh: (m) => { activeWaterMesh = m; },
      setStadiumCrowd: (b, h) => { stadiumCrowd = b; stadiumCrowdHeads = h; },
      setStadiumScoreMesh: (m) => { stadiumScoreMesh = m; },
      addAmbient,
      addSignboard,
      addFlagPole,
      addInstancedLamps,
      addAndeanBackdrop,
      addWindowBay,
      addPoliceCar,
      addCentralMonolith,
      addFlamePile,
    };
    void (buildSierraVenue(v, venueCtx) || buildCoastAmazonVenue(v, venueCtx) || buildSportsVenue(v, venueCtx));

    // B2 — CLIMA Y FAUNA AMBIENTAL POR REGIÓN
    const climate = getRegionalClimate(v);
    if (climate === 'costa' || climate === 'galapagos') {
      for (let i = 0; i < 6; i++) {
        const bird = i % 3 === 0 ? createFrigatebird() : createSeagull();
        venueGroup.add(bird.root);
        climateBirds.push({
          mesh: bird.root,
          radius: 10 + (i % 3) * 4.5,
          height: 11.5 + (i % 3) * 2.2,
          speed: 0.42 + (i % 4) * 0.08,
          phase: i * 1.15,
          flapRate: i % 3 === 0 ? 2.6 : 7.5,
          flapAmp: i % 3 === 0 ? 0.14 : 0.32,
        });
      }
    } else if (climate === 'amazonia') {
      const ffMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
      const ffGeo = new THREE.SphereGeometry(0.11, 6, 6);
      for (let i = 0; i < 22; i++) {
        const ff = new THREE.Mesh(ffGeo, ffMat);
        const bx = -16 + ((i * 7.3) % 32);
        const by = 1.2 + ((i * 1.9) % 4.5);
        const bz = -4 + ((i * 5.7) % 22);
        ff.position.set(bx, by, bz);
        venueGroup.add(ff);
        climateFireflies.push({ mesh: ff, bx, by, bz, phase: i * 0.9 });
      }
    }

    if (v === 'laguna_quilotoa' || v === 'laguna_yambo_avc' || v === 'casa_del_arbol_banos' || v === 'panecillo_quito') {
      for (let i = 0; i < 2; i++) {
        const condor = createCondor();
        venueGroup.add(condor.root);
        climateBirds.push({
          mesh: condor.root,
          radius: 17 + i * 6,
          height: 14 + i * 3.5,
          speed: 0.16 + i * 0.03,
          phase: i * 3.1,
          flapRate: 1.1,
          flapAmp: 0.08,
        });
      }
    }

    if (v === 'mitad_del_mundo' || v === 'laguna_quilotoa' || v === 'laguna_yambo_avc' || v === 'casa_del_arbol_banos') {
      [[-17, 6, 1.9], [-18.5, 9.5, 0.8], [17.5, 7.5, -1.7]].forEach(([lx, lz, rot], i) => {
        const spot = getSafeOutdoorAnchor(v, lx, lz, 1.2);
        addAmbient(createLlama(i), spot.x, 0, spot.z, rot);
      });
    }

    const shore: Partial<Record<VenueTheme, number>> = {
      galapagos_tortugas: 12.6,
      laguna_yambo_avc: 12.6,
      mataje_frontera: 13.6,
      cruces_guayaquil_1922: 16.8,
      malecon_abdala: 16.2,
    };
    const shoreZ = shore[v];
    if (shoreZ !== undefined) {
      for (let i = 0; i < 46; i++) {
        const x = -24 + i * 1.05 + Math.sin(i * 7.1) * 0.4;
        if (Math.abs(x) < 6) continue;
        const pebble = createRockMesh('river', i % 2, 2);
        const size = 0.14 + Math.abs(Math.sin(i * 3.7)) * 0.3;
        pebble.position.set(x, 0, shoreZ + Math.sin(i * 2.3) * 0.5);
        pebble.scale.set(size * 1.2, size * 0.8, size);
        pebble.rotation.y = i * 1.7;
        venueGroup.add(pebble);
      }
    }

    // B3 — PUESTO DE COMIDA TÍPICA ECUATORIANA INTERACTIVO
    const skipFoodStall =
      v === 'estadio_atahualpa_2001' ||
      v === 'atlanta_1996' ||
      v === 'giro_carapaz_2019' ||
      v === 'bajada_coches_quito' ||
      v === 'cancha_ecuavoley' ||
      v === 'taller_guayasamin_1950';
    if (!skipFoodStall) {
      const dishLabel =
        climate === 'costa' || climate === 'galapagos'
          ? 'Encebollado'
          : climate === 'amazonia'
            ? 'Maito Amazónico'
            : era.index % 2 === 0
              ? 'Hornado'
              : 'Empanadas';
      const stall = createFoodStallMesh(dishLabel, climate === 'costa' ? 0xef4444 : 0xf59e0b);
      const stallPos = getSafeOutdoorAnchor(v, 15.6, 16.4, 1.6);
      stall.position.set(stallPos.x, 0, stallPos.z);
      stall.rotation.y = -Math.PI * 0.78;
      venueGroup.add(stall);
    }

    // Upgrade iconic centerpiece with modular Spline GLB landmark when available
    skipSmallShadows(venueGroup);
    if (!decorOnly) attachVenueLandmarkGlb(v, venueGroup, aniso);
  };

  const buildVenueDecor = (era: EraDefinition, aniso: number): VenueDecor => {
    decorOnly = true;
    buildVenue(era, aniso);
    const floorMaterial = floorVariant(plazaFloor.material as THREE.Material);
    plazaFloor.material = floorMaterial;
    const animals = ambientAnimals;
    for (const bird of climateBirds) venueGroup.remove(bird.mesh);
    for (const fly of climateFireflies) venueGroup.remove(fly.mesh);
    const decor = new THREE.Group();
    if (venueGroup.children.length) decor.add(...venueGroup.children);
    const textures = activeSignTextures;
    activeSignTextures = [];
    clearVenue();
    currentVenue = null;
    decorOnly = false;
    return {
      group: decor,
      floorGeometry: plazaFloorGeo,
      floorMaterial,
      curbGeometry: plazaCurb.geometry,
      curbMaterial: mats.stone,
      textures,
      animate: (elapsed) => {
        for (const update of animals) update(elapsed);
      },
    };
  };

  const setOpenWorld = (center: THREE.Vector3 | null) => {
    const open = center !== null;
    const entering = open && plazaFloor.visible;
    plazaFloor.visible = !open;
    plazaCurb.visible = !open;
    outerGround.visible = !open;
    venueGroup.visible = !open;
    skyDome.visible = !open;
    cloudsMesh.visible = !open;
    skyDome.scale.setScalar(open ? 8 : 1);
    skyDome.renderOrder = open ? -1 : 0;
    const x = center?.x ?? 0;
    const y = center?.y ?? 0;
    const z = center?.z ?? 0;
    skyDome.position.set(x, y, z);
    cloudsMesh.position.set(x, open ? y + 45 : 0, z);
    rainLines.position.set(x, y, z);
    if (entering) {
      surroundings.setVenue('atlanta_1996');
      clearVenue();
      currentVenue = null;
    }
  };

  return {
    group,
    beaconLight,
    buildVenueDecor,
    setOpenWorld,
    updateEraVisuals: (era: EraDefinition, aniso: number) => {
      plazaFloor.visible = true;
      plazaCurb.visible = true;
      outerGround.visible = true;
      venueGroup.visible = true;
      skyDome.visible = true;
      if (activeSkyTex) {
        activeSkyTex.dispose();
      }
      activeSkyTex = createSkyDomeTexture(era.skyHex, era.fogHex);
      skyDomeMat.map = activeSkyTex;
      skyDomeMat.needsUpdate = true;

      if (currentVenue !== era.venue) {
        buildVenue(era, aniso);
        plazaFloor.material = floorVariant(plazaFloor.material as THREE.Material);
      }
      beaconLight.intensity = era.isBlackoutEra ? 2.6 : 0;
    },
    updateAmbient: (elapsed: number, isBlackoutDark: boolean, isRaining = false, isCelebrating = false) => {
      // Animate stadium crowd: Mexican WAVE during play, ecstatic jumping on GOAL!
      if (stadiumCrowd && stadiumCrowdHeads && stadiumCrowdBase.length > 0) {
        for (let i = 0; i < stadiumCrowdBase.length; i++) {
          const b = stadiumCrowdBase[i];
          const wave = Math.max(0, Math.sin(elapsed * 2.9 - b.x * 0.22 - b.z * 0.08));
          const jump = isCelebrating
            ? Math.abs(Math.sin(elapsed * 14.5 + b.phase)) * 0.68
            : Math.pow(wave, 3) * 0.42 + Math.abs(Math.sin(elapsed * 3.0 + b.phase)) * 0.05;
          cloudDummy.position.set(b.x, b.y + jump, b.z);
          cloudDummy.scale.set(1.15, 1, 0.72);
          cloudDummy.updateMatrix();
          stadiumCrowd.setMatrixAt(i, cloudDummy.matrix);

          cloudDummy.position.set(b.x, b.y + 0.56 + jump, b.z);
          cloudDummy.scale.set(1, 1.05, 1);
          cloudDummy.updateMatrix();
          stadiumCrowdHeads.setMatrixAt(i, cloudDummy.matrix);
        }
        stadiumCrowd.instanceMatrix.needsUpdate = true;
        stadiumCrowdHeads.instanceMatrix.needsUpdate = true;
      }
      // Drift soft Andean clouds overhead
      for (let i = 0; i < cloudCount; i++) {
        const c = cloudSeeds[i];
        const cx = ((c.x + elapsed * c.spd + 100) % 200) - 100;
        cloudDummy.position.set(cx, c.y, c.z);
        cloudDummy.scale.set(c.sx, c.sy, c.sz);
        cloudDummy.updateMatrix();
        cloudsMesh.setMatrixAt(i, cloudDummy.matrix);
      }
      cloudsMesh.instanceMatrix.needsUpdate = true;
      cloudMat.color.setHex(isBlackoutDark ? 0x1e293b : isRaining ? 0x64748b : 0xfffdf8);

      // Wet-ground reflection boost & animated rain streaks during rain events
      rainLines.visible = isRaining;
      if (isRaining) {
        const pos = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          let y = pos.getY(i * 2) - 0.48;
          if (y < 0.2) y = 19.5;
          const x = pos.getX(i * 2);
          pos.setY(i * 2, y);
          pos.setX(i * 2 + 1, x - 0.16);
          pos.setY(i * 2 + 1, y - 0.95);
        }
        pos.needsUpdate = true;
        mats.cobble.roughness = 0.28;
        mats.asphalt.roughness = 0.3;
      } else {
        mats.cobble.roughness = 0.72;
        mats.asphalt.roughness = 0.76;
      }
      if (activeFlagMesh) {
        const pos = activeFlagMesh.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const wave = Math.sin(elapsed * 4.2 + x * 1.4) * 0.14 * ((x + 1.6) / 3.2);
          pos.setZ(i, wave);
        }
        pos.needsUpdate = true;
      }

      if (activeWaterMesh) {
        activeWaterMesh.position.y = 0.04 + Math.sin(elapsed * 2.0) * 0.025;
        waterBump.offset.x = (elapsed * 0.045) % 1;
        waterBump.offset.y = (elapsed * 0.028) % 1;
      }

      if (sirenLights.length > 0) {
        if (reduceFlashes) {
          // Brillo suave y lento, sin alternar rojo/azul.
          const glow = 1.0 + Math.sin(elapsed * 1.6) * 0.25;
          sirenLights.forEach((mesh) => {
            (mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = glow;
          });
        } else {
          const flip = Math.sin(elapsed * 12) > 0;
          sirenLights.forEach((mesh, idx) => {
            const mat = mesh.material as THREE.MeshStandardMaterial;
            mat.emissiveIntensity = (idx % 2 === 0 ? flip : !flip) ? 2.0 : 0.2;
          });
        }
      }

      if (flickeringFlames.length > 0) {
        flickeringFlames.forEach((f, idx) => {
          f.scale.setScalar(0.88 + Math.sin(elapsed * 11 + idx * 1.7) * 0.16);
        });
      }

      windUniform.value = elapsed;
      for (const animate of ambientAnimals) animate(elapsed);

      if (climateBirds.length > 0) {
        for (let i = 0; i < climateBirds.length; i++) {
          const b = climateBirds[i];
          const a = elapsed * b.speed + b.phase;
          b.mesh.position.set(
            Math.cos(a) * b.radius,
            b.height + Math.sin(elapsed * 2.2 + b.phase) * 0.65,
            4 + Math.sin(a) * (b.radius * 0.75),
          );
          b.mesh.rotation.y = -a;
          const flap = Math.sin(elapsed * b.flapRate + b.phase) * b.flapAmp;
          if (b.mesh.children[0]) b.mesh.children[0].rotation.z = 0.18 + flap;
          if (b.mesh.children[1]) b.mesh.children[1].rotation.z = -0.18 - flap;
        }
      }

      if (climateFireflies.length > 0) {
        for (let i = 0; i < climateFireflies.length; i++) {
          const f = climateFireflies[i];
          f.mesh.position.set(
            f.bx + Math.sin(elapsed * 1.3 + f.phase) * 0.9,
            f.by + Math.cos(elapsed * 1.7 + f.phase) * 0.45,
            f.bz + Math.cos(elapsed * 1.1 + f.phase) * 0.9,
          );
          const s = 0.65 + Math.abs(Math.sin(elapsed * 3.5 + f.phase)) * 0.75;
          f.mesh.scale.setScalar(s);
        }
      }

      mats.lampGlow.emissiveIntensity = isBlackoutDark
        ? reduceFlashes
          ? 0.2
          : 0.08 + Math.max(0, Math.sin(elapsed * 14)) * 0.25
        : 0.72;
      beaconLight.intensity = isBlackoutDark ? (reduceFlashes ? 3.4 : 3.4 + Math.sin(elapsed * 8) * 0.8) : 0;
    },
    setReduceFlashes: (reduce: boolean) => {
      reduceFlashes = reduce;
    },
    setStadiumGoalScored: (scored: boolean, aniso: number) => {
      if (!stadiumScoreMesh) return;
      const tex = createComicSignTexture(
        scored ? '¡CLASIFICADOS AL MUNDIAL!' : 'ATAHUALPA · 7 NOV 2001',
        scored ? 'ECU  1  -  1  URU  ·  GOL' : 'ECU  0  -  1  URU',
        '#0f172a',
        scored ? '#22c55e' : '#facc15',
        aniso,
      );
      activeSignTextures.push(tex);
      (stadiumScoreMesh.material as THREE.MeshBasicMaterial).map = tex;
      (stadiumScoreMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
    },
  };
}
