import * as THREE from 'three';
import { getRegionalClimate, getSafeOutdoorAnchor } from '../rules';
import type { EraDefinition, VenueTheme } from '../types';
import { createDiabloPillaroMask, createFoodStallMesh } from './glbExpansion';
import { attachVenueLandmarkGlb } from './glbLandmarks';
import { applyFloorVariation, getColonialPlazaKit, getPlazaPaths } from './colonialPlaza';
import { getCobblePhotoTextures, getRoofPhotoTextures, withRepeat } from './photoTextures';
import { createSurroundings } from './surroundings';
import { createBooby, createCondor, createFrigatebird, createLlama, createMarineIguana, createSeagull, createTortoise, type AnimalRig } from './fauna';
import { createRockMesh, createSingleTree, plantTrees } from './flora';
import { windUniform } from './natureGeometry';
import {
  createAsphaltTextures,
  createColonialStuccoTextures,
  createComicSignTexture,
  createEarthTextures,
  createEcuadorFlagTexture,
  createGrassTextures,
  createPlazaCobbleTextures,
  createRoseWindowTexture,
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
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geo = mesh.geometry;
    if (geo && !geo.userData?.sharedAsset) geo.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (mat && !mat.userData?.sharedAsset) mat.dispose();
    }
    if ((mesh as THREE.InstancedMesh).isInstancedMesh) (mesh as THREE.InstancedMesh).dispose();
    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) (mesh as THREE.SkinnedMesh).skeleton.dispose();
  });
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
      bumpMap: asphalt.bumpMap,
      bumpScale: 0.08,
      roughness: 0.76,
      metalness: 0.1,
      envMapIntensity: 0.75,
    }),
    earthJungle: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: earthTex.map,
      bumpMap: earthTex.bumpMap,
      bumpScale: 0.08,
      roughness: 0.94,
    }),
    grassField: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: grassFieldTex.map,
      bumpMap: grassFieldTex.bumpMap,
      bumpScale: 0.05,
      roughness: 0.9,
    }),
    grassOuter: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: grassOuterTex.map,
      roughness: 0.94,
    }),
    water: new THREE.MeshStandardMaterial({
      color: 0x135a7a,
      bumpMap: waterBump,
      bumpScale: 0.16,
      roughness: 0.12,
      metalness: 0.65,
      envMapIntensity: 1.4,
    }),
    stucco: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: carondeletStucco.map,
      bumpMap: carondeletStucco.bumpMap,
      bumpScale: 0.06,
      roughness: 0.84,
    }),
    warmStucco: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: warmStucco.map,
      bumpMap: warmStucco.bumpMap,
      bumpScale: 0.06,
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
      bumpMap: woodTex.bumpMap,
      bumpScale: 0.06,
      roughness: 0.82,
    }),
    iron: new THREE.MeshStandardMaterial({ color: 0x1f2430, roughness: 0.36, metalness: 0.78 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x6b7b8f, roughness: 0.32, metalness: 0.76 }),
    stone: new THREE.MeshStandardMaterial({
      color: 0xd9d0bf,
      map: carondeletStucco.map,
      bumpMap: carondeletStucco.bumpMap,
      bumpScale: 0.05,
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

  // Protect shared plaza materials from disposal when venues switch or unmount
  for (const mat of Object.values(mats)) {
    mat.userData.sharedAsset = true;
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
  plazaCurb.position.set(0, -0.1, 5);
  plazaCurb.receiveShadow = true;
  group.add(plazaCurb);

  // Main Playable Arena Floor
  const plazaFloorGeo = new THREE.PlaneGeometry(52, 42, 52, 42);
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
      tex.dispose();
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

    if (v === 'carondelet' || v === 'gradas_garcia_moreno') {
      plazaFloor.material = mats.cobble;
      const is1875 = v === 'gradas_garcia_moreno';

      // Main Palacio de Carondelet Colonial Facade
      const mainBlock = new THREE.Mesh(
        new THREE.BoxGeometry(38, 10.0, 6.6),
        is1875 ? mats.warmStucco : mats.stucco,
      );
      mainBlock.position.set(0, 5.0, -11.6);
      mainBlock.castShadow = true;
      mainBlock.receiveShadow = true;
      venueGroup.add(mainBlock);

      // Clean Pitched Terracotta Colonial Roof + Stone Cornice (strictly above y = 10.1)
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(38.8, 0.46, 7.6), mats.stone);
      cornice.position.set(0, 10.15, -11.5);
      const roofFront = new THREE.Mesh(new THREE.BoxGeometry(39.4, 0.32, 4.4), mats.terracotta);
      roofFront.position.set(0, 11.15, -9.65);
      roofFront.rotation.x = 0.42;
      const roofBack = new THREE.Mesh(new THREE.BoxGeometry(39.4, 0.32, 4.4), mats.terracotta);
      roofBack.position.set(0, 11.15, -13.55);
      roofBack.rotation.x = -0.42;
      const roofRidge = new THREE.Mesh(new THREE.BoxGeometry(39.5, 0.34, 0.55), mats.terracotta);
      roofRidge.position.set(0, 12.05, -11.6);
      venueGroup.add(cornice, roofFront, roofBack, roofRidge);

      // Grand Stone Staircase
      for (let s = 0; s < 4; s++) {
        const step = new THREE.Mesh(
          new THREE.BoxGeometry(17 - s * 1.3, 0.24, 2.4 - s * 0.4),
          mats.stone,
        );
        step.position.set(0, 0.12 + s * 0.22, -7.0 - s * 0.42);
        step.receiveShadow = true;
        venueGroup.add(step);
      }

      // Arched Colonnade + Recessed Mullioned Upper Windows
      for (let i = -4; i <= 4; i++) {
        const cx = i * 4.0;
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 0.95), mats.stone);
        plinth.position.set(cx, 0.28, -7.85);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 4.2, 12), mats.stucco);
        col.position.set(cx, 2.5, -7.85);
        col.castShadow = true;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.32, 0.98), mats.stone);
        cap.position.set(cx, 4.65, -7.85);
        venueGroup.add(plinth, col, cap);
        addWindowBay(cx, 7.1, -8.25, i % 2 === 0);
      }

      // Presidential Balcony with Wrought-Iron Railings
      const balcony = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.36, 1.85), mats.stone);
      balcony.position.set(0, 4.82, -7.4);
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.1, 0.1), mats.iron);
      railTop.position.set(0, 5.75, -6.55);
      venueGroup.add(balcony, railTop);
      for (let bx = -5.6; bx <= 5.6; bx += 0.8) {
        const baluster = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), mats.iron);
        baluster.position.set(bx, 5.3, -6.55);
        venueGroup.add(baluster);
      }

      // Plaza Grande dressing: painted colonial house rows, stone walkways, bunting,
      // benches, planters, flowerbeds and vendor stalls (built once, reused).
      venueGroup.add(
        getColonialPlazaKit({ wood: mats.wood, iron: mats.iron, stone: mats.stone, terracotta: roofPhotoBase }, aniso),
        getPlazaPaths(aniso),
      );

      addSignboard(
        is1875 ? 'QUITO · 1875' : 'QUITO · 1830',
        is1875 ? 'GRADAS DE CARONDELET' : 'PALACIO DE CARONDELET',
        0,
        9.15,
        -8.2,
        10.5,
        1.85,
        0,
        aniso,
      );
      addFlagPole(0, 11.8, -10.6, 5.2);
      addCentralMonolith(mats.stone, is1875 ? 0xd62828 : 0xe6b82e);
      addAndeanBackdrop(0x5d7d99, true);
      addInstancedLamps([[-14, -3], [14, -3], [-14, 15], [14, 15]]);
      plantTrees(
        venueGroup,
        [[-20, 18], [20, 18], [-21, -4], [21, -4], [-23.4, 4.6], [23.4, 4.6], [-23.4, 12.6], [23.4, 12.6]],
        ['arupo', 'capuli'],
      );
    } else if (v === 'chimbacalle_tren') {
      plazaFloor.material = mats.earthJungle;

      const station = new THREE.Mesh(new THREE.BoxGeometry(32, 8.4, 6.2), mats.warmStucco);
      station.position.set(0, 4.2, -11.4);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(33.4, 0.9, 7.6), mats.terracotta);
      roof.position.set(0, 8.8, -11.4);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(32, 0.35, 4.4), mats.iron);
      canopy.position.set(0, 5.0, -7.4);
      venueGroup.add(station, roof, canopy);
      [-10, -5, 5, 10].forEach((wx) => addWindowBay(wx, 6.4, -8.25, true));
      addSignboard('FERROCARRIL TRANSANDINO', 'ESTACIÓN DE CHIMBACALLE · 1895', 0, 7.4, -8.2, 12.4, 1.9, 0, aniso);
      addFlagPole(0, 9.2, -10.5, 4.5);

      for (const rz of [8.5, 11.2]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(46, 0.14, 0.22), mats.steel);
        rail.position.set(0, 0.08, rz);
        venueGroup.add(rail);
      }
      for (let tx = -20; tx <= 20; tx += 1.8) {
        const tie = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 3.4), mats.wood);
        tie.position.set(tx, 0.04, 9.85);
        venueGroup.add(tie);
      }

      // Detailed Steam Locomotive
      const loco = new THREE.Group();
      loco.position.set(-11.0, 0, 9.85);
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.55, 2.5), mats.iron);
      chassis.position.set(0, 0.85, 0);
      const boiler = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 4.4, 16), mats.iron);
      boiler.rotation.z = Math.PI / 2;
      boiler.position.set(0.7, 1.95, 0);
      const brassBand = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.2, 16), mats.gold);
      brassBand.rotation.z = Math.PI / 2;
      brassBand.position.set(1.6, 1.95, 0);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.2, 2.65), mats.red);
      cab.position.set(-2.1, 2.2, 0);
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 1.45, 10), mats.gold);
      stack.position.set(2.3, 3.2, 0);
      loco.add(chassis, boiler, brassBand, cab, stack);
      venueGroup.add(loco);

      const crate1 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.4, 3.0), mats.wood);
      crate1.position.set(10.5, 1.2, 10.8);
      venueGroup.add(crate1);

      addAndeanBackdrop(0x567794, true);
      addInstancedLamps([[-16, -2], [16, -2], [-16, 15], [16, 15]]);
      plantTrees(venueGroup, [[-22, 16], [22, 16], [-22, -2], [22, -2]], ['eucalyptus', 'alder']);
    } else if (v === 'cruces_guayaquil_1922') {
      plazaFloor.material = mats.cobble;

      const customs = new THREE.Mesh(new THREE.BoxGeometry(36, 9.0, 6.2), mats.warmStucco);
      customs.position.set(0, 4.5, -11.4);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(37, 0.9, 7.2), mats.terracotta);
      roof.position.set(0, 9.3, -11.4);
      venueGroup.add(customs, roof);
      [-12, -6, 6, 12].forEach((wx) => addWindowBay(wx, 5.8, -8.25, true));
      addSignboard('GUAYAQUIL · 15 NOV 1922', 'LAS CRUCES SOBRE EL AGUA', 0, 7.8, -8.2, 12.6, 1.9, 0, aniso);
      addFlagPole(0, 9.8, -10.5, 4.6);

      [-11.0, 11.0].forEach((px) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 2.6), mats.wood);
        post.position.set(px, 1.3, 7.0);
        venueGroup.add(post);
      });

      const water = new THREE.Mesh(new THREE.PlaneGeometry(80, 32), mats.water);
      water.rotation.x = -Math.PI / 2;
      water.position.set(0, 0.04, 31.8);
      venueGroup.add(water);
      activeWaterMesh = water;

      for (const side of [-15, 15]) {
        const seawall = new THREE.Mesh(new THREE.BoxGeometry(22, 0.95, 1.25), mats.stone);
        seawall.position.set(side, 0.48, 15.8);
        venueGroup.add(seawall);
      }

      [-10, -4, 0, 5, 11].forEach((cx, i) => {
        const crossG = new THREE.Group();
        crossG.position.set(cx, 0.25, 18.8 + (i % 2) * 1.6);
        const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 1.8), mats.wood);
        const hBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.24), mats.wood);
        hBar.position.z = -0.35;
        crossG.add(vBar, hBar);
        venueGroup.add(crossG);
      });

      plantTrees(venueGroup, [[-19, -2], [19, -2], [-19, 13], [19, 13]], ['royalPalm', 'coconut']);
      addInstancedLamps([[-12, 15], [0, 15], [12, 15]]);
    } else if (v === 'lago_agrio') {
      plazaFloor.material = mats.earthJungle;

      const camp = new THREE.Mesh(new THREE.BoxGeometry(28, 6.4, 6.2), mats.steel);
      camp.position.set(0, 3.2, -11.4);
      venueGroup.add(camp);
      addSignboard('AMAZONÍA · 1972', 'POZO LAGO AGRIO · OLEODUCTO SOTE', 0, 5.2, -8.2, 12.6, 1.9, 0, aniso);
      addFlagPole(0, 6.4, -10.5, 4.6);

      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 50, 14), mats.gold);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0, 1.25, -8.2);
      venueGroup.add(pipe);

      [-10.0, 10.0].forEach((dx) => {
        const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.0, 4.4), mats.stone);
        base.position.set(dx, 0.5, 10.0);
        const tower = new THREE.Mesh(new THREE.ConeGeometry(2.1, 13.8, 4), mats.iron);
        tower.position.set(dx, 7.8, 10.0);
        tower.rotation.y = Math.PI / 4;
        venueGroup.add(base, tower);
        addFlamePile(dx, 12.6);
      });

      plantTrees(
        venueGroup,
        [
          [-22, -4], [-22, 6], [-22, 16], [22, -4], [22, 6], [22, 16],
          [-12, 21], [12, 21], [-26, -14], [26, -14],
        ],
        ['kapok', 'amazonPalm'],
      );
      addInstancedLamps([[-14, -2], [14, -2]]);
    } else if (v === 'laguna_yambo_avc') {
      plazaFloor.material = mats.earthJungle;

      const wall = new THREE.Mesh(new THREE.BoxGeometry(32, 7.2, 5.2), mats.stone);
      wall.position.set(0, 3.6, -11.4);
      venueGroup.add(wall);
      addSignboard('COTOPAXI · 1984–1988', 'LAGUNA DE YAMBO · VERDAD Y JUSTICIA', 0, 5.5, -8.7, 13.6, 1.9, 0, aniso);
      addFlagPole(0, 7.2, -10.5, 4.4);

      const water = new THREE.Mesh(new THREE.PlaneGeometry(80, 32), mats.water);
      water.rotation.x = -Math.PI / 2;
      water.position.set(0, 0.05, 28.5);
      venueGroup.add(water);
      activeWaterMesh = water;

      const pier = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.36, 9.8), mats.wood);
      pier.position.set(0, 0.2, 16.5);
      venueGroup.add(pier);
      [-2.6, 2.6].forEach((px) => {
        for (let pz = 12.5; pz <= 20.5; pz += 2.6) {
          const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.2, 8), mats.wood);
          piling.position.set(px, 0.55, pz);
          venueGroup.add(piling);
        }
      });

      addPoliceCar(-16.5, -3.0, 0.45);
      addAndeanBackdrop(0x4c6075, false);
      plantTrees(venueGroup, [[-21, 5], [21, 5], [-19, -5], [19, -5]], ['eucalyptus', 'alder']);
      addInstancedLamps([[-3.0, 12.5], [3.0, 12.5]]);
    } else if (v === 'malecon_abdala') {
      plazaFloor.material = mats.cobble;

      const stage = new THREE.Mesh(new THREE.BoxGeometry(32, 2.2, 7.2), mats.stageDark);
      stage.position.set(0, 1.1, -11.4);
      const backdrop = new THREE.Mesh(new THREE.BoxGeometry(30, 8.2, 0.9), mats.orange);
      backdrop.position.set(0, 5.8, -14.2);
      venueGroup.add(stage, backdrop);
      addSignboard('MALECÓN · 1996', 'EL SHOW DE LA TARIMA', 0, 7.4, -13.6, 14.5, 2.0, 0, aniso);
      addFlagPole(13.5, 2.2, -10.5, 5.0);

      const barrier = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.3, 1.8), mats.gold);
      barrier.position.set(0, 0.65, 10.65);
      venueGroup.add(barrier);

      const water = new THREE.Mesh(new THREE.PlaneGeometry(80, 32), mats.water);
      water.rotation.x = -Math.PI / 2;
      water.position.set(0, 0.04, 32.0);
      venueGroup.add(water);
      activeWaterMesh = water;

      plantTrees(venueGroup, [[-19, -2], [19, -2], [-18, 14], [18, 14]], ['royalPalm', 'ceibo']);
      addInstancedLamps([[-14, 15], [14, 15]]);
    } else if (v === 'feriado_bancario') {
      plazaFloor.material = mats.asphalt;

      const bank = new THREE.Mesh(new THREE.BoxGeometry(36, 10.4, 6.6), mats.stone);
      bank.position.set(0, 5.2, -11.4);
      venueGroup.add(bank);
      for (let i = -3; i <= 3; i++) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.64, 8.8, 14), mats.hospitalWhite);
        col.position.set(i * 4.6, 4.4, -8.0);
        venueGroup.add(col);
      }
      const shutter = new THREE.Mesh(new THREE.BoxGeometry(10.5, 4.6, 0.4), mats.iron);
      shutter.position.set(0, 2.3, -8.1);
      venueGroup.add(shutter);

      addSignboard('CRISIS ECUATORIANA · 1999', 'FERIADO BANCARIO · BÓVEDAS CERRADAS', 0, 8.8, -8.0, 13.6, 1.9, 0, aniso);
      addFlagPole(0, 10.4, -10.5, 4.6);

      addCentralMonolith(mats.gold, 0x16a34a);
      [-12.6, 12.6].forEach((ax) => {
        const atm = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.2, 2.8), mats.blue);
        atm.position.set(ax, 1.6, 5.6);
        venueGroup.add(atm);
      });
      addInstancedLamps([[-15, -2], [15, -2], [-15, 16], [15, 16]]);
    } else if (v === 'hospital_30s') {
      plazaFloor.material = mats.asphalt;

      const hosp = new THREE.Mesh(new THREE.BoxGeometry(38, 10.6, 6.6), mats.hospitalWhite);
      hosp.position.set(0, 5.3, -11.4);
      const band = new THREE.Mesh(new THREE.BoxGeometry(38.2, 1.1, 6.7), mats.blue);
      band.position.set(0, 4.6, -11.4);
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.2, 0.3), mats.red);
      crossV.position.set(-13.2, 7.6, -8.0);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.95, 0.3), mats.red);
      crossH.position.set(-13.2, 7.6, -8.0);
      const balcony = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.4, 1.85), mats.stone);
      balcony.position.set(0, 5.4, -7.6);
      venueGroup.add(hosp, band, crossV, crossH, balcony);
      [-8, 8, 14].forEach((wx) => addWindowBay(wx, 7.5, -8.08, false));

      // Flanking Ambulance / Security Barricades (matches updated colliders, keeping center open for Defense Zone!)
      [-13.6, 13.6].forEach((bx) => {
        const block = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.4, 3.4), mats.stone);
        block.position.set(bx, 0.7, 9.35);
        venueGroup.add(block);
      });

      addSignboard('30 DE SEPTIEMBRE · 2010', 'HOSPITAL DE LA POLICÍA NACIONAL', 0, 8.6, -8.0, 13.5, 1.9, 0, aniso);
      addPoliceCar(-14.5, -3.5, 0.3);
      addPoliceCar(14.5, -3.5, -0.35);
      addAndeanBackdrop(0x746760, false);
      addInstancedLamps([[-16, 4], [16, 4], [-16, 16], [16, 16]]);
    } else if (v === 'mataje_frontera') {
      plazaFloor.material = mats.earthJungle;

      const postL = new THREE.Mesh(new THREE.BoxGeometry(2.2, 7.5, 2.2), mats.stone);
      postL.position.set(-8.5, 3.75, -10.5);
      const postR = new THREE.Mesh(new THREE.BoxGeometry(2.2, 7.5, 2.2), mats.stone);
      postR.position.set(8.5, 3.75, -10.5);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(19.5, 2.4, 2.4), mats.iron);
      lintel.position.set(0, 7.6, -10.5);
      venueGroup.add(postL, postR, lintel);
      addSignboard('FRONTERA NORTE · MEMORIA', 'VOCES DE LA FRONTERA', 0, 7.6, -9.2, 13.2, 1.9, 0, aniso);
      addFlagPole(0, 8.8, -10.5, 4.2);

      const water = new THREE.Mesh(new THREE.PlaneGeometry(80, 32), mats.water);
      water.rotation.x = -Math.PI / 2;
      water.position.set(0, 0.04, 29.5);
      venueGroup.add(water);
      activeWaterMesh = water;

      const deck = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.35, 11.2), mats.asphalt);
      deck.position.set(0, 0.2, 17.5);
      venueGroup.add(deck);
      [-4.9, 4.9].forEach((bx) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.2, 11.2), mats.steel);
        rail.position.set(bx, 1.25, 17.5);
        venueGroup.add(rail);
      });

      plantTrees(venueGroup, [[-20, -2], [-20, 8], [20, -2], [20, 8]], ['mangrove', 'amazonPalm', 'kapok']);
      addInstancedLamps([[-5.2, 12], [5.2, 12]]);
    } else if (v === 'arbolito_paro') {
      plazaFloor.material = mats.grassField;

      const asamblea = new THREE.Mesh(new THREE.BoxGeometry(38, 9.6, 6.6), mats.stone);
      asamblea.position.set(0, 4.8, -11.4);
      const mural = new THREE.Mesh(new THREE.BoxGeometry(22, 4.2, 0.35), mats.terracotta);
      mural.position.set(0, 5.2, -8.0);
      venueGroup.add(asamblea, mural);
      addSignboard('PARO NACIONAL · 2019 / 2022', 'PARQUE EL ARBOLITO · QUITO', 0, 8.5, -8.0, 14, 1.9, 0, aniso);
      addFlagPole(0, 9.6, -10.5, 4.8);

      // Solidarity Tents flanking center (center stays open for Defense Zone!)
      [-11.8, 11.8].forEach((tx, idx) => {
        const tent = new THREE.Mesh(
          new THREE.ConeGeometry(2.6, 3.2, 4),
          idx === 0 ? mats.blue : mats.red,
        );
        tent.position.set(tx, 1.6, 12.3);
        tent.rotation.y = Math.PI / 4;
        venueGroup.add(tent);
      });

      addAndeanBackdrop(0x56697a, true);
      plantTrees(venueGroup, [[-20, -2], [20, -2], [-20, 16], [20, 16]], ['eucalyptus', 'arupo']);
      addInstancedLamps([[-14, 4], [14, 4]]);
    } else if (v === 'escuela_policia') {
      plazaFloor.material = mats.asphalt;

      const wall = new THREE.Mesh(new THREE.BoxGeometry(38, 7.6, 4.6), mats.hospitalWhite);
      wall.position.set(0, 3.8, -11.4);
      const gate = new THREE.Mesh(new THREE.BoxGeometry(9.2, 5.6, 1.0), mats.iron);
      gate.position.set(0, 2.8, -8.9);
      const garita = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.4, 3.8), mats.stone);
      garita.position.set(-10.5, 2.2, -8.5);
      venueGroup.add(wall, gate, garita);

      addSignboard('MEMORIA CÍVICA', 'VIGILIA POR LA VERDAD Y LA JUSTICIA', 0, 6.9, -8.9, 14.5, 1.9, 0, aniso);
      addCentralMonolith(mats.purple, 0xc084fc);
      addPoliceCar(14.5, -4.0, -0.35);
      addAndeanBackdrop(0x5b5173, false);
      addInstancedLamps([[-14, 2], [14, 2], [-14, 16], [14, 16]]);
    } else if (v === 'tc_television') {
      plazaFloor.material = mats.asphalt;

      const studio = new THREE.Mesh(new THREE.BoxGeometry(36, 9.6, 6.0), mats.blue);
      studio.position.set(0, 4.8, -11.4);
      const screen = new THREE.Mesh(new THREE.BoxGeometry(16, 4.6, 0.35), mats.windowGlass);
      screen.position.set(0, 4.2, -8.2);
      const onAir = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.1, 0.4), mats.sirenRed);
      onAir.position.set(-12.2, 7.6, -8.2);
      venueGroup.add(studio, screen, onAir);
      sirenLights.push(onAir);

      addSignboard('SEÑAL EN VIVO', 'ESTUDIOS CANAL X · FICCIÓN', 0, 8.2, -8.1, 14, 1.9, 0, aniso);

      // Satellite Broadcast Van on Right (center studio floor stays open for Defense Zone!)
      const van = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.8, 3.4), mats.hospitalWhite);
      van.position.set(14.5, 1.4, 9.6);
      const dish = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.9, 12), mats.steel);
      dish.position.set(14.5, 3.6, 9.6);
      dish.rotation.z = 0.5;
      venueGroup.add(van, dish);

      addInstancedLamps([[-16, -2], [16, -2], [-16, 16], [16, 16]]);
    } else if (v === 'quitofest_bicentenario') {
      plazaFloor.material = mats.asphalt;

      const stageDeck = new THREE.Mesh(new THREE.BoxGeometry(34, 2.2, 7.5), mats.stageDark);
      stageDeck.position.set(0, 1.1, -11.4);
      const rigWall = new THREE.Mesh(new THREE.BoxGeometry(32, 9.5, 1.2), mats.red);
      rigWall.position.set(0, 6.2, -14.6);
      const trussTop = new THREE.Mesh(new THREE.BoxGeometry(35, 1.0, 7.8), mats.iron);
      trussTop.position.set(0, 10.8, -11.4);
      venueGroup.add(stageDeck, rigWall, trussTop);

      addSignboard('PARQUE BICENTENARIO · NOCHE DE APAGONES', 'QUITOROCK · LOLABUMBUM', 0, 7.8, -13.8, 15, 2.0, 0, aniso);
      addFlagPole(15, 2.2, -10.5, 5.2);

      [-13.1, 13.1].forEach((sx) => {
        const spk = new THREE.Mesh(new THREE.BoxGeometry(3.0, 6.8, 2.8), mats.stageDark);
        spk.position.set(sx, 3.4, 0.15);
        const woofer = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.2, 14), mats.gold);
        woofer.rotation.x = Math.PI / 2;
        woofer.position.set(sx, 4.6, 1.6);
        venueGroup.add(spk, woofer);
      });

      const foh = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.4, 2.8), mats.iron);
      foh.position.set(0, 1.2, 11.5);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.4, 3.4), mats.gold);
      canopy.position.set(0, 3.6, 11.5);
      venueGroup.add(foh, canopy);

      addAndeanBackdrop(0x28324c, false);
      addInstancedLamps([[-18, 14], [18, 14]]);
    } else if (v === 'malvinas_guayaquil') {
      plazaFloor.material = mats.grassField;

      const pitchBorder = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.45, 28), mats.whiteLine);
      pitchBorder.rotation.x = -Math.PI / 2;
      pitchBorder.position.set(0, 0.03, 7.5);
      const centerLine = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 16), mats.whiteLine);
      centerLine.rotation.x = -Math.PI / 2;
      centerLine.position.set(0, 0.03, 7.5);
      const northTouch = new THREE.Mesh(new THREE.PlaneGeometry(31, 0.25), mats.whiteLine);
      northTouch.rotation.x = -Math.PI / 2;
      northTouch.position.set(0, 0.03, -0.5);
      const southTouch = new THREE.Mesh(new THREE.PlaneGeometry(31, 0.25), mats.whiteLine);
      southTouch.rotation.x = -Math.PI / 2;
      southTouch.position.set(0, 0.03, 15.5);
      venueGroup.add(pitchBorder, centerLine, northTouch, southTouch);

      [-15.5, 15.5].forEach((gx) => {
        const postN = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.0, 10), mats.hospitalWhite);
        postN.position.set(gx, 1.5, 4.8);
        const postS = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.0, 10), mats.hospitalWhite);
        postS.position.set(gx, 1.5, 10.2);
        const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 5.6, 10), mats.hospitalWhite);
        crossbar.rotation.x = Math.PI / 2;
        crossbar.position.set(gx, 3.0, 7.5);
        venueGroup.add(postN, postS, crossbar);
      });

      // Coastal Guayaquil Houses with Textured Stucco, Balconies, Doors & Corrugated Roofs
      const houseColors = [0xd49b3c, 0x2c6e9b, 0xb84038, 0x387a52, 0xc76832];
      const houseDoorGeo = new THREE.BoxGeometry(1.45, 2.35, 0.18);
      const balconyGeo = new THREE.BoxGeometry(5.6, 0.24, 0.88);
      houseColors.forEach((hex, idx) => {
        const hx = -16 + idx * 8;
        const hHeight = 6.4 + (idx % 2) * 1.4;
        const house = new THREE.Mesh(
          new THREE.BoxGeometry(7.2, hHeight, 5.4),
          new THREE.MeshStandardMaterial({
            color: hex,
            bumpMap: carondeletStucco.bumpMap,
            bumpScale: 0.04,
            roughness: 0.82,
          }),
        );
        house.position.set(hx, hHeight / 2, -11.4);
        house.castShadow = true;
        venueGroup.add(house);

        const roof = new THREE.Mesh(new THREE.BoxGeometry(7.7, 0.42, 6.0), mats.steel);
        roof.position.set(hx, hHeight + 0.21, -11.4);
        venueGroup.add(roof);

        const door = new THREE.Mesh(houseDoorGeo, mats.wood);
        door.position.set(hx - 1.5, 1.18, -8.68);
        const balcony = new THREE.Mesh(balconyGeo, mats.hospitalWhite);
        balcony.position.set(hx, 3.35, -8.35);
        venueGroup.add(door, balcony);
        addWindowBay(hx + 1.5, 1.8, -8.68, idx % 2 === 0);
        addWindowBay(hx - 1.5, 4.7, -8.68, idx % 2 === 1);
        addWindowBay(hx + 1.5, 4.7, -8.68, true);
      });

      addSignboard('PUERTO SUR · MEMORIA CÍVICA', 'CAMINATA POR LA NIÑEZ Y LA VIDA', 0, 8.8, -8.4, 16, 2.0, 0, aniso);
      addFlagPole(0, 9.4, -10.5, 4.6);

      const altar = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.1, 2.4), mats.hospitalWhite);
      altar.position.set(0, 0.55, 14.6);
      venueGroup.add(altar);
      [-1.3, -0.45, 0.45, 1.3].forEach((cx) => {
        const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.7, 10), mats.gold);
        candle.position.set(cx, 1.45, 14.6);
        const flame = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), mats.fireGlow);
        flame.position.set(cx, 1.9, 14.6);
        flickeringFlames.push(flame);
        venueGroup.add(candle, flame);
      });

      plantTrees(venueGroup, [[-21, 0], [21, 0], [-21, 15], [21, 15]], ['coconut', 'ceibo']);
      addInstancedLamps([[-15, -3], [15, -3], [-15, 17], [15, 17]]);
    } else if (v === 'estadio_atahualpa_2001') {
      // ESTADIO OLÍMPICO ATAHUALPA — 7 NOV 2001 (ECUADOR vs URUGUAY)
      plazaFloor.material = mats.grassField;

      // Crisp pitch markings (penalty box, sidelines, center circle)
      const lineMat = mats.whiteLine;
      const addLine = (w: number, d: number, x: number, z: number) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lineMat);
        m.rotation.x = -Math.PI / 2;
        m.position.set(x, 0.03, z);
        venueGroup.add(m);
      };
      addLine(38, 0.25, 0, -9.8); // Goal line
      addLine(38, 0.25, 0, 20.5); // Bottom touchline
      addLine(0.25, 30.5, -19, 5.35);
      addLine(0.25, 30.5, 19, 5.35);
      addLine(18, 0.24, 0, -1.2); // Penalty box front
      addLine(0.24, 8.6, -9, -5.5);
      addLine(0.24, 8.6, 9, -5.5);
      const centerRing = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.45, 32), lineMat);
      centerRing.rotation.x = -Math.PI / 2;
      centerRing.position.set(0, 0.03, 12.5);
      venueGroup.add(centerRing);

      // 3D Soccer Goal at z = -9.8 (width 8.8m, height 3.2m)
      const postGeo = new THREE.CylinderGeometry(0.14, 0.14, 3.3, 10);
      const leftPost = new THREE.Mesh(postGeo, lineMat);
      leftPost.position.set(-4.4, 1.65, -9.8);
      const rightPost = new THREE.Mesh(postGeo, lineMat);
      rightPost.position.set(4.4, 1.65, -9.8);
      const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 9.0, 10), lineMat);
      crossbar.rotation.z = Math.PI / 2;
      crossbar.position.set(0, 3.25, -9.8);
      const netMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        wireframe: true,
      });
      const backNet = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 3.2, 18, 8), netMat);
      backNet.position.set(0, 1.6, -12.0);
      const topNet = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 2.2, 18, 5), netMat);
      topNet.rotation.x = Math.PI / 2;
      topNet.position.set(0, 3.2, -10.9);
      venueGroup.add(leftPost, rightPost, crossbar, backNet, topNet);

      // 3-Sided Tiered Concrete Grandstands
      for (let tier = 0; tier < 4; tier++) {
        const h = 1.4 + tier * 1.45;
        const northStand = new THREE.Mesh(new THREE.BoxGeometry(52, 1.4, 2.4), mats.stone);
        northStand.position.set(0, h, -16.0 - tier * 2.3);
        const westStand = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 42), mats.stone);
        westStand.position.set(-24.0 - tier * 2.3, h, 4);
        const eastStand = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 42), mats.stone);
        eastStand.position.set(24.0 + tier * 2.3, h, 4);
        venueGroup.add(northStand, westStand, eastStand);
      }

      // 240 Realistic Instanced Ecuadorian Fans (sculpted torso/shoulders + head, ~78% yellow / ~22% blue!)
      const fanBodyGeo = new THREE.CylinderGeometry(0.32, 0.23, 0.78, 8);
      const fanHeadGeo = new THREE.SphereGeometry(0.19, 8, 6);
      const fanBodyMat = new THREE.MeshStandardMaterial({ roughness: 0.68 });
      const fanHeadMat = new THREE.MeshStandardMaterial({ roughness: 0.55 });
      const fanPositions: Array<{ x: number; y: number; z: number; phase: number; color: number; skin: number }> = [];
      // 7 yellow vs 2 blue (~78% yellow, ~22% blue — clearly more yellow than blue!)
      const jerseyColors = [0xfacc15, 0xfacc15, 0xfde047, 0xfacc15, 0x1d4ed8, 0xfacc15, 0xfde047, 0x2563eb, 0xfacc15];
      const skinTones = [0xe0b28e, 0xd1946a, 0xc98b63, 0x9e6240, 0xd9a17b];
      for (let tier = 0; tier < 4; tier++) {
        const y = 2.5 + tier * 1.45;
        for (let i = 0; i < 32; i++) {
          fanPositions.push({
            x: -22 + i * 1.42 + (tier % 2) * 0.5,
            y,
            z: -16.0 - tier * 2.3,
            phase: Math.random() * Math.PI * 2,
            color: jerseyColors[(i * 3 + tier) % jerseyColors.length],
            skin: skinTones[(i + tier) % skinTones.length],
          });
        }
        for (let i = 0; i < 14; i++) {
          fanPositions.push({
            x: -24.0 - tier * 2.3,
            y,
            z: -11 + i * 2.2,
            phase: Math.random() * Math.PI * 2,
            color: jerseyColors[(i * 2 + tier) % jerseyColors.length],
            skin: skinTones[(i + tier + 1) % skinTones.length],
          });
          fanPositions.push({
            x: 24.0 + tier * 2.3,
            y,
            z: -11 + i * 2.2,
            phase: Math.random() * Math.PI * 2,
            color: jerseyColors[(i * 5 + tier) % jerseyColors.length],
            skin: skinTones[(i + tier + 2) % skinTones.length],
          });
        }
      }
      stadiumCrowd = new THREE.InstancedMesh(fanBodyGeo, fanBodyMat, fanPositions.length);
      stadiumCrowdHeads = new THREE.InstancedMesh(fanHeadGeo, fanHeadMat, fanPositions.length);
      const d = new THREE.Object3D();
      const col = new THREE.Color();
      fanPositions.forEach((fp, idx) => {
        d.position.set(fp.x, fp.y, fp.z);
        d.scale.set(1.15, 1, 0.72); // Broad shoulder silhouette
        d.updateMatrix();
        stadiumCrowd!.setMatrixAt(idx, d.matrix);
        col.setHex(fp.color);
        stadiumCrowd!.setColorAt(idx, col);

        d.position.set(fp.x, fp.y + 0.56, fp.z);
        d.scale.set(1, 1.05, 1);
        d.updateMatrix();
        stadiumCrowdHeads!.setMatrixAt(idx, d.matrix);
        col.setHex(fp.skin);
        stadiumCrowdHeads!.setColorAt(idx, col);
      });
      stadiumCrowd.instanceMatrix.needsUpdate = true;
      stadiumCrowdHeads.instanceMatrix.needsUpdate = true;
      if (stadiumCrowd.instanceColor) stadiumCrowd.instanceColor.needsUpdate = true;
      if (stadiumCrowdHeads.instanceColor) stadiumCrowdHeads.instanceColor.needsUpdate = true;
      stadiumCrowdBase = fanPositions.map(({ x, y, z, phase }) => ({ x, y, z, phase }));
      venueGroup.add(stadiumCrowd, stadiumCrowdHeads);

      // Giant Stadium Scoreboard above north stand
      const sbTex = createComicSignTexture('ATAHUALPA · 7 NOV 2001', 'ECU  0  -  1  URU', '#0f172a', '#facc15', aniso);
      activeSignTextures.push(sbTex);
      stadiumScoreMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(18, 4.2),
        new THREE.MeshBasicMaterial({ map: sbTex }),
      );
      stadiumScoreMesh.position.set(0, 12.2, -23.2);
      venueGroup.add(stadiumScoreMesh);

      // 4 Floodlight Towers
      for (const [tx, tz] of [[-26, -18], [26, -18], [-26, 20], [26, 20]]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 19, 8), mats.steel);
        pole.position.set(tx, 9.5, tz);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.8, 0.8), mats.lampGlow);
        lamp.position.set(tx, 19.2, tz);
        lamp.lookAt(0, 0, 2);
        venueGroup.add(pole, lamp);
      }
      addFlagPole(-18, 0, -9.8, 2.2);
      addFlagPole(18, 0, -9.8, 2.2);
    } else if (v === 'taller_guayasamin_1950') {
      // INTERIOR DE LA CASA EN QUITO FRENTE A LA BASÍLICA (7 NOV 1950 — TERTULIA DE LA VASIJA DE BARRO)
      plazaFloor.material = new THREE.MeshStandardMaterial({
        color: 0x5c3a21,
        roughness: 0.72,
        metalness: 0.06,
      });

      const adobeMat = new THREE.MeshStandardMaterial({ color: 0xe6d5b8, roughness: 0.9 });
      const wainscotMat = new THREE.MeshStandardMaterial({ color: 0x3f2414, roughness: 0.75 });
      const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xa84c28, roughness: 0.62, metalness: 0.08 });
      const velvetMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.85 });
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, metalness: 0.82, roughness: 0.28 });
      const candleGlow = new THREE.MeshBasicMaterial({ color: 0xffd27d });

      // Alfombra andina central tejida
      const rugOuter = new THREE.Mesh(
        new THREE.BoxGeometry(11.5, 0.05, 13.0),
        new THREE.MeshStandardMaterial({ color: 0x7c1d24, roughness: 0.95 }),
      );
      rugOuter.position.set(0, 0.03, 6.2);
      const rugInner = new THREE.Mesh(
        new THREE.BoxGeometry(9.2, 0.06, 10.6),
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.94 }),
      );
      rugInner.position.set(0, 0.035, 6.2);
      venueGroup.add(rugOuter, rugInner);

      // Paredes laterales coloniales (Este y Oeste) con zócalo de madera y apliques cálidos
      for (const side of [-1, 1]) {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.9, 9.5, 30), adobeMat);
        wall.position.set(side * 18.2, 4.75, 6.0);
        wall.receiveShadow = true;
        const wainscot = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.2, 30), wainscotMat);
        wainscot.position.set(side * 18.1, 1.1, 6.0);
        venueGroup.add(wall, wainscot);

        // Apliques coloniales con luz cálida
        for (const wz of [-3, 6, 14]) {
          const sconce = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.65, 8), brassMat);
          sconce.position.set(side * 17.55, 4.2, wz);
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), candleGlow);
          bulb.position.set(side * 17.45, 4.65, wz);
          venueGroup.add(sconce, bulb);
        }
      }

      // Pared Norte con 3 grandes ventanales arqueados mirando hacia la Basílica del Voto Nacional de noche!
      for (const px of [-14.2, -5.5, 5.5, 14.2]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 9.5, 0.95), adobeMat);
        pillar.position.set(px, 4.75, -8.4);
        const base = new THREE.Mesh(new THREE.BoxGeometry(3.55, 2.2, 1.05), wainscotMat);
        base.position.set(px, 1.1, -8.4);
        venueGroup.add(pillar, base);
      }
      const northLintel = new THREE.Mesh(new THREE.BoxGeometry(37.2, 2.2, 1.0), adobeMat);
      northLintel.position.set(0, 8.4, -8.4);
      const northSill = new THREE.Mesh(new THREE.BoxGeometry(37.2, 1.6, 1.05), wainscotMat);
      northSill.position.set(0, 0.8, -8.4);
      venueGroup.add(northLintel, northSill);

      // Vigas de madera colonial en el techo + gran lámpara de bronce central (araña)
      for (const bz of [-5, 1, 7, 13]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(36.5, 0.45, 0.55), wainscotMat);
        beam.position.set(0, 9.2, bz);
        venueGroup.add(beam);
      }
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 6), brassMat);
      chain.position.set(0, 7.9, 6.5);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.09, 8, 24), brassMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 6.7, 6.5);
      venueGroup.add(chain, ring);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const c = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), candleGlow);
        c.position.set(Math.cos(a) * 1.75, 6.95, 6.5 + Math.sin(a) * 1.75);
        venueGroup.add(c);
      }
      const warmLamp = new THREE.PointLight(0xffb86c, 2.6, 36, 1.3);
      warmLamp.position.set(0, 6.5, 6.5);
      venueGroup.add(warmLamp);

      // CABALLETE DE GUAYASAMÍN CON EL CUADRO «EL ORIGEN» (textura artística procedural en canvas)
      const easelGroup = new THREE.Group();
      easelGroup.position.set(0, 0, -6.2);
      for (const lx of [-0.95, 0.95]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.6, 0.12), wainscotMat);
        leg.position.set(lx, 1.8, 0.25);
        leg.rotation.x = -0.14;
        easelGroup.add(leg);
      }
      const backLeg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.5, 0.12), wainscotMat);
      backLeg.position.set(0, 1.7, -0.75);
      backLeg.rotation.x = 0.28;
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.14, 0.28), wainscotMat);
      shelf.position.set(0, 1.45, 0.35);
      easelGroup.add(backLeg, shelf);

      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 320;
      const ctx2d = canvas.getContext('2d');
      if (ctx2d) {
        const grad = ctx2d.createLinearGradient(0, 0, 0, 320);
        grad.addColorStop(0, '#1e1b2e');
        grad.addColorStop(0.55, '#5c2d16');
        grad.addColorStop(1, '#26140c');
        ctx2d.fillStyle = grad;
        ctx2d.fillRect(0, 0, 256, 320);
        // Silueta expresionista de vasija de barro luminosa y semilla de origen
        ctx2d.fillStyle = '#c2592b';
        ctx2d.beginPath();
        ctx2d.ellipse(128, 195, 76, 88, 0, 0, Math.PI * 2);
        ctx2d.fill();
        ctx2d.fillStyle = '#8f3918';
        ctx2d.fillRect(92, 92, 72, 30);
        ctx2d.strokeStyle = '#facc15';
        ctx2d.lineWidth = 6;
        ctx2d.beginPath();
        ctx2d.arc(128, 195, 44, 0.3, Math.PI * 1.7);
        ctx2d.stroke();
        ctx2d.fillStyle = '#fde68a';
        ctx2d.beginPath();
        ctx2d.arc(128, 192, 22, 0, Math.PI * 2);
        ctx2d.fill();
      }
      const paintingTex = new THREE.CanvasTexture(canvas);
      paintingTex.colorSpace = THREE.SRGBColorSpace;
      activeSignTextures.push(paintingTex);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.55, 3.05, 0.12), brassMat);
      frame.position.set(0, 3.0, 0.16);
      frame.rotation.x = -0.1;
      const artMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(2.25, 2.75),
        new THREE.MeshStandardMaterial({ map: paintingTex, roughness: 0.5 }),
      );
      artMesh.position.set(0, 3.0, 0.24);
      artMesh.rotation.x = -0.1;
      easelGroup.add(frame, artMesh);
      venueGroup.add(easelGroup);

      // PEDESTAL CENTRAL CON LA VASIJA DE BARRO ESCULPIDA (LatheGeometry) Y VELAS
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 1.25, 16), wainscotMat);
      ped.position.set(0, 0.625, 6.5);
      ped.castShadow = true;
      const vaseProfile = [
        new THREE.Vector2(0.01, 0.0),
        new THREE.Vector2(0.45, 0.05),
        new THREE.Vector2(0.78, 0.45),
        new THREE.Vector2(0.84, 0.95),
        new THREE.Vector2(0.52, 1.35),
        new THREE.Vector2(0.36, 1.55),
        new THREE.Vector2(0.52, 1.78),
        new THREE.Vector2(0.44, 1.82),
      ];
      const vase = new THREE.Mesh(new THREE.LatheGeometry(vaseProfile, 24), terracottaMat);
      vase.position.set(0, 1.25, 6.5);
      vase.castShadow = true;
      venueGroup.add(ped, vase);

      // Velas cálidas alrededor de la vasija
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const cx = Math.cos(a) * 0.92;
        const cz = 6.5 + Math.sin(a) * 0.92;
        const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.28, 8), adobeMat);
        wax.position.set(cx, 1.39, cz);
        const flame = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), candleGlow);
        flame.position.set(cx, 1.58, cz);
        venueGroup.add(wax, flame);
      }

      // BIBLIOTECA COLONIAL (Oeste — donde Carrera Andrade toma el libro de Marcel Proust)
      const bookcase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.4, 5.2), wainscotMat);
      bookcase.position.set(-16.9, 2.2, 1.5);
      venueGroup.add(bookcase);
      const bookColors = [0xb91c1c, 0x1d4ed8, 0xd97706, 0x15803d, 0x7c3aed, 0x92400e];
      for (let shelfIdx = 0; shelfIdx < 4; shelfIdx++) {
        for (let b = 0; b < 9; b++) {
          const bk = new THREE.Mesh(
            new THREE.BoxGeometry(0.42, 0.62, 0.38),
            new THREE.MeshStandardMaterial({ color: bookColors[(shelfIdx * 3 + b) % bookColors.length], roughness: 0.8 }),
          );
          bk.position.set(-16.45, 0.85 + shelfIdx * 0.95, -0.5 + b * 0.48);
          venueGroup.add(bk);
        }
      }

      // SOFÁS BOHEMIOS, MESAS DE TERTULIA Y GUITARRAS ACÚSTICAS
      for (const [sx, sz, rot] of [[15.8, 1.5, -Math.PI / 2], [15.0, 11.5, -Math.PI * 0.65], [-14.2, 11.5, Math.PI * 0.65]] as Array<[number, number, number]>) {
        const sofa = new THREE.Group();
        sofa.position.set(sx, 0, sz);
        sofa.rotation.y = rot;
        const seat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.65, 1.25), velvetMat);
        seat.position.set(0, 0.45, 0);
        const back = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.25, 0.35), velvetMat);
        back.position.set(0, 1.0, -0.48);
        sofa.add(seat, back);
        venueGroup.add(sofa);
      }
      // Guitarra criolla junto al puesto de Benítez y Valencia
      const gBody = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.16, 14), terracottaMat);
      gBody.rotation.x = Math.PI / 2;
      gBody.position.set(2.4, 0.72, 10.4);
      const gNeck = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.95, 0.08), wainscotMat);
      gNeck.position.set(2.4, 1.45, 10.35);
      venueGroup.add(gBody, gNeck);

      addSignboard('QUITO · 7 DE NOVIEMBRE DE 1950', 'TERTULIA DE LA VASIJA DE BARRO', 0, 7.6, -7.8, 12.5, 1.5, 0, aniso);
    } else if (v === 'basilica_quito') {
      // BASÍLICA DEL VOTO NACIONAL — QUITO (NEOGÓTICA)
      plazaFloor.material = mats.cobble;
      const stoneDark = new THREE.MeshStandardMaterial({ color: 0x6b6760, roughness: 0.86, bumpMap: carondeletStucco.bumpMap, bumpScale: 0.08 });
      const nave = new THREE.Mesh(new THREE.BoxGeometry(22, 16, 12), stoneDark);
      nave.position.set(0, 8, -16);
      nave.castShadow = true;
      venueGroup.add(nave);
      // Twin Neo-Gothic Towers with pointed spires & golden crosses
      for (const tx of [-8.2, 8.2]) {
        const tower = new THREE.Mesh(new THREE.BoxGeometry(5.2, 26, 5.2), stoneDark);
        tower.position.set(tx, 13, -12.2);
        tower.castShadow = true;
        const spire = new THREE.Mesh(new THREE.ConeGeometry(3.4, 11, 4), stoneDark);
        spire.position.set(tx, 31.5, -12.2);
        spire.rotation.y = Math.PI / 4;
        const cross = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.4, 0.35), mats.gold);
        cross.position.set(tx, 38, -12.2);
        const crossBar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.35, 0.35), mats.gold);
        crossBar.position.set(tx, 38.4, -12.2);
        // Gothic arched window slot
        const arch = new THREE.Mesh(new THREE.BoxGeometry(1.6, 5.2, 0.3), mats.warmWindowGlow);
        arch.position.set(tx, 17, -9.5);
        venueGroup.add(tower, spire, cross, crossBar, arch);
      }
      // Glowing Rose Window in center
      const roseTex = createRoseWindowTexture();
      activeSignTextures.push(roseTex);
      const rose = new THREE.Mesh(
        new THREE.CircleGeometry(2.9, 24),
        new THREE.MeshBasicMaterial({ map: roseTex }),
      );
      rose.position.set(0, 12.2, -9.85);
      venueGroup.add(rose);
      // Central portal & grand steps
      const portal = new THREE.Mesh(new THREE.BoxGeometry(4.2, 6.2, 0.6), mats.wood);
      portal.position.set(0, 3.1, -9.9);
      venueGroup.add(portal);
      for (let s = 0; s < 4; s++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(24 - s * 1.2, 0.25, 1.4), mats.stone);
        step.position.set(0, 0.12 + s * 0.22, -7.2 - s * 0.9);
        venueGroup.add(step);
      }
      addSignboard('QUITO · PATRIMONIO CULTURAL', 'BASÍLICA DEL VOTO NACIONAL', 0, 17.5, -9.8, 12, 1.7, 0, aniso);
      addInstancedLamps([[-14, -2], [14, -2], [-14, 15], [14, 15]]);
      plantTrees(venueGroup, [[-19, 2], [19, 2], [-19, 14], [19, 14]], ['arupo', 'capuli']);
    } else if (v === 'panecillo_quito') {
      // EL PANECILLO — QUITO (VIRGEN ALADA Y MIRADOR)
      plazaFloor.material = mats.cobble;
      const plazaDisk = new THREE.Mesh(new THREE.CylinderGeometry(18, 22, 0.25, 32), mats.stone);
      plazaDisk.position.set(0, -0.05, 6);
      venueGroup.add(plazaDisk);
      // Monumental Pedestal & Winged Virgin Statue (silver-aluminum finish)
      const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.4, 3.5, 12), mats.stone);
      pedBase.position.set(0, 1.75, -10.5);
      const pedMid = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.2, 6.5, 12), mats.stone);
      pedMid.position.set(0, 6.75, -10.5);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(2.0, 16, 12), mats.steel);
      globe.position.set(0, 11.4, -10.5);
      const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.78, roughness: 0.25, envMapIntensity: 1.4 });
      const robe = new THREE.Mesh(new THREE.ConeGeometry(1.85, 8.8, 14), silverMat);
      robe.position.set(0, 16.8, -10.5);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.82, 12, 10), silverMat);
      head.position.set(0, 21.8, -10.5);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.1, 8, 20), mats.gold);
      halo.position.set(0, 22.4, -10.5);
      // Wide iconic wings!
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.2, 0.3), silverMat);
        wing.position.set(side * 2.9, 18.8, -11.4);
        wing.rotation.z = side * 0.48;
        wing.rotation.y = side * -0.25;
        venueGroup.add(wing);
      }
      venueGroup.add(pedBase, pedMid, globe, robe, head, halo);
      // Central decorative mirador planter (matches collider)
      const planter = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.1, 0.85, 16), mats.stone);
      planter.position.set(0, 0.42, 11.5);
      const flowers = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 0.35, 14), mats.grassField);
      flowers.position.set(0, 0.9, 11.5);
      venueGroup.add(planter, flowers);
      // Mirador perimeter railing (removed when the walkable HD Panecillo hill is mounted behind it)
      for (let i = -20; i <= 20; i += 2.5) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 0.16), mats.iron);
        rail.position.set(i, 0.5, -6.8);
        rail.userData.replacedByLandmark = true;
        venueGroup.add(rail);
      }
      addSignboard('MIRADOR DE QUITO · 1975', 'EL PANECILLO · VIRGEN ALADA', 0, 5.2, -7.2, 11, 1.5, 0, aniso);
      addInstancedLamps([[-12, -4], [12, -4], [-14, 10], [14, 10]]);
    } else if (v === 'galapagos_tortugas') {
      // PARQUE NACIONAL GALÁPAGOS — PLAYA Y TORTUGAS GIGANTES
      plazaFloor.material = new THREE.MeshStandardMaterial({ color: 0xf3dfb6, roughness: 0.92, bumpMap: earthTex.bumpMap, bumpScale: 0.04 });
      // Turquoise ocean on south edge
      activeWaterMesh = new THREE.Mesh(new THREE.PlaneGeometry(80, 32), mats.water);
      activeWaterMesh.rotation.x = -Math.PI / 2;
      activeWaterMesh.position.set(0, 0.04, 28.5);
      venueGroup.add(activeWaterMesh);
      for (const [i, [rx, rz, rs]] of [[-13, 6, 1.8], [13, 6, 1.9], [-18, -6, 3.2], [18, -6, 3.0], [0, -13, 4.5]].entries()) {
        const rock = createRockMesh('lava', i % 2, 8);
        rock.position.set(rx, 0, rz);
        rock.scale.set(rs * 1.2, rs * 0.95, rs);
        rock.rotation.y = i * 1.3;
        venueGroup.add(rock);
      }
      for (const [i, [tx, tz, rot]] of [[-7, -5.5, 0.6], [7.5, -6.0, -0.8], [14, 11.5, -2.2]].entries()) {
        const tortoise = createTortoise(i);
        tortoise.root.position.set(tx, 0, tz);
        tortoise.root.rotation.y = rot;
        tortoise.root.userData.dynamic = true;
        venueGroup.add(tortoise.root);
        ambientAnimals.push((t) => {
          tortoise.head.rotation.x = Math.max(0, Math.sin(t * 0.21 + i * 2.2)) * 0.75;
          tortoise.head.rotation.y = Math.sin(t * 0.33 + i) * 0.3;
        });
      }
      const perch = new THREE.Raycaster(new THREE.Vector3(-13, 8, 6), new THREE.Vector3(0, -1, 0));
      venueGroup.updateMatrixWorld(true);
      const perchY = perch.intersectObjects(venueGroup.children, false)[0]?.point.y ?? 0;
      for (const [i, [ix, iy, iz, rot]] of [[-13, perchY, 6, 1.9], [-10.4, 0, 8.4, 0.7], [10.4, 0, 7.4, -0.9], [-4.5, 0, 11.6, 2.8]].entries()) {
        addAmbient(createMarineIguana(i), ix, iy, iz, rot);
      }
      for (const [i, [bx, bz, rot]] of [[-9.5, 11.2, 0.4], [-8.4, 11.9, -0.7], [9.6, 11.4, -0.3], [17, 4, -1.4]].entries()) {
        addAmbient(createBooby(i), bx, 0, bz, rot);
      }
      addSignboard('ISLAS ENCANTADAS · 1959', 'PARQUE NACIONAL GALÁPAGOS', 0, 6.2, -10.5, 14, 1.9, 0, aniso);
      plantTrees(venueGroup, [[-19, 1], [19, 1], [-16, 11], [16, 8]], ['scalesia', 'cactus']);
    } else if (v === 'atlanta_1996' || v === 'giro_carapaz_2019') {
      const isBike = v === 'giro_carapaz_2019';
      // Lush infield grass covering the full arena; oval track sits centered at (0, 7.0) with rx=16.5, rz=10.5
      plazaFloor.material = mats.grassOuter;
      const trackMat = isBike
        ? mats.asphalt
        : new THREE.MeshStandardMaterial({ color: 0xb5442e, roughness: 0.84, bumpMap: asphalt.bumpMap, bumpScale: 0.04 });

      // Helper to build a closed flat oval ribbon via Shape + hole
      const makeOvalRing = (rxIn: number, rzIn: number, rxOut: number, rzOut: number, mat: THREE.Material, y: number) => {
        const outer = new THREE.Shape();
        const segs = 48;
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          const x = Math.cos(a) * rxOut;
          const z = Math.sin(a) * rzOut;
          if (i === 0) outer.moveTo(x, z);
          else outer.lineTo(x, z);
        }
        const hole = new THREE.Path();
        for (let i = segs; i >= 0; i--) {
          const a = (i / segs) * Math.PI * 2;
          const x = Math.cos(a) * rxIn;
          const z = Math.sin(a) * rzIn;
          if (i === segs) hole.moveTo(x, z);
          else hole.lineTo(x, z);
        }
        outer.holes.push(hole);
        const geo = new THREE.ShapeGeometry(outer);
        const m = new THREE.Mesh(geo, mat);
        m.rotation.x = -Math.PI / 2;
        m.position.set(0, y, 7.0);
        m.receiveShadow = true;
        return m;
      };

      // Main oval circuit surface + crisp inner/outer lane curbs
      venueGroup.add(makeOvalRing(13.2, 7.2, 19.8, 13.8, trackMat, 0.025));
      venueGroup.add(makeOvalRing(13.1, 7.1, 13.38, 7.38, mats.whiteLine, 0.038));
      venueGroup.add(makeOvalRing(19.62, 13.62, 19.9, 13.9, mats.whiteLine, 0.038));

      // Centerline dashes / extra lane lines
      const dashMat = isBike ? mats.gold : mats.whiteLine;
      const dashCount = 32;
      for (let i = 0; i < dashCount; i++) {
        const a = (i / dashCount) * Math.PI * 2;
        const dx = Math.cos(a) * 16.5;
        const dz = 7.0 + Math.sin(a) * 10.5;
        const tx = -Math.sin(a) * 16.5;
        const tz = Math.cos(a) * 10.5;
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 1.5), dashMat);
        dash.rotation.x = -Math.PI / 2;
        dash.rotation.z = -Math.atan2(tx, tz);
        dash.position.set(dx, 0.042, dz);
        venueGroup.add(dash);
      }

      // Checkered Start/Finish line at bottom straight (0, 17.5)
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 8; c++) {
          const sq = new THREE.Mesh(
            new THREE.PlaneGeometry(0.7, 0.78),
            (r + c) % 2 === 0 ? mats.whiteLine : mats.iron,
          );
          sq.rotation.x = -Math.PI / 2;
          sq.position.set(-0.35 + r * 0.7, 0.048, 14.7 + c * 0.78);
          venueGroup.add(sq);
        }
      }

      // Start/Finish Overhead Arch right over (0, 17.5)
      const accentMat = isBike
        ? new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.4, emissive: 0xbe185d, emissiveIntensity: 0.35 })
        : mats.gold;
      const startArch = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.28, 8, 20, Math.PI), accentMat);
      startArch.rotation.y = Math.PI / 2;
      startArch.position.set(0, 0.1, 17.5);
      venueGroup.add(startArch);

      // Decorative low barriers around outer oval edge
      const barCount = 24;
      for (let i = 0; i < barCount; i++) {
        const a = (i / barCount) * Math.PI * 2;
        const bx = Math.cos(a) * 20.6;
        const bz = 7.0 + Math.sin(a) * 14.6;
        if (bz > 20.8 || bz < -8.0) continue;
        const tx = -Math.sin(a) * 20.6;
        const tz = Math.cos(a) * 14.6;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.75, 2.2), i % 2 === 0 ? accentMat : mats.whiteLine);
        bar.position.set(bx, 0.38, bz);
        bar.rotation.y = Math.atan2(tx, tz);
        venueGroup.add(bar);
      }

      // Infield emblem: bright grass diamond/ring in center
      venueGroup.add(makeOvalRing(0.1, 0.1, 12.6, 6.6, mats.grassField, 0.018));

      if (!isBike) {
        // Torch & rear stands for 1996 Golden Track
        const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.35, 7.5, 10), mats.steel);
        torch.position.set(-14, 3.75, -10.5);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(1.0, 2.2, 8), mats.fireGlow);
        flame.position.set(-14, 8.6, -10.5);
        flickeringFlames.push(flame);
        venueGroup.add(torch, flame);
        addSignboard('26 JUL 1996 · 2 VUELTAS', 'PISTA DE ORO · MARCHA', 0, 10.5, -9.8, 14, 1.8, 0, aniso);
      } else {
        // Snowy Andean peaks framing the cycling summit circuit
        for (const [mx, mz, mh, mr] of [[-24, -18, 24, 14], [24, -18, 26, 15], [0, -28, 30, 18]]) {
          const peak = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 6), mats.stone);
          peak.position.set(mx, mh / 2 - 2, mz);
          const snow = new THREE.Mesh(new THREE.ConeGeometry(mr * 0.48, mh * 0.48, 6), mats.snow);
          snow.position.set(mx, mh * 0.74 - 2, mz);
          venueGroup.add(peak, snow);
        }
        addSignboard('2 JUN 2019 · 3 VUELTAS', 'CIRCUITO CUMBRE · GRAN VUELTA', 0, 10.5, -9.8, 15, 1.8, 0, aniso);
      }
    } else if (v === 'mitad_del_mundo') {
      // MITAD DEL MUNDO — QUITO (MONUMENTO Y LÍNEA 0°00'00")
      plazaFloor.material = mats.cobble;
      // Iconic yellow equatorial line crossing the entire plaza!
      const eqLine = new THREE.Mesh(new THREE.PlaneGeometry(50, 0.55), mats.gold);
      eqLine.rotation.x = -Math.PI / 2;
      eqLine.position.set(0, 0.035, 10.5);
      venueGroup.add(eqLine);
      // Monumental truncated pyramid in the center (matches collider)
      const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.8, 7.2), mats.stone);
      base.position.set(0, 0.9, 10.5);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 3.2, 14.5, 4), mats.stone);
      shaft.rotation.y = Math.PI / 4;
      shaft.position.set(0, 9.0, 10.5);
      shaft.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 3.2), mats.stone);
      cap.position.set(0, 16.6, 10.5);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(2.1, 16, 12), mats.gold);
      globe.position.set(0, 19.2, 10.5);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.14, 8, 24), mats.gold);
      ring.position.set(0, 19.2, 10.5);
      ring.rotation.x = Math.PI * 0.35;
      // Fallback centrepiece: hidden once the walkable HD monument is mounted behind the plaza.
      for (const m of [base, shaft, cap, globe, ring]) m.userData.replacedByLandmark = true;
      venueGroup.add(base, shaft, cap, globe, ring);
      addSignboard('LATITUD 0° 00\' 00"', 'MITAD DEL MUNDO · QUITO', 0, 6.2, -10.0, 14, 1.8, 0, aniso);
      addInstancedLamps([[-14, 2], [14, 2], [-14, 16], [14, 16]]);
      plantTrees(venueGroup, [[-19, -2], [19, -2], [-19, 14], [19, 14]], ['eucalyptus', 'capuli']);
    } else if (v === 'catedral_cuenca') {
      // CATEDRAL NUEVA DE CUENCA — 3 CÚPULAS CELESTES
      plazaFloor.material = mats.cobble;
      const brickMat = new THREE.MeshStandardMaterial({ color: 0x9b4436, roughness: 0.84, bumpMap: carondeletStucco.bumpMap, bumpScale: 0.06 });
      const domeBlue = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.22, metalness: 0.35, envMapIntensity: 1.3 });
      const facade = new THREE.Mesh(new THREE.BoxGeometry(24, 13.5, 10), brickMat);
      facade.position.set(0, 6.75, -14.5);
      facade.castShadow = true;
      venueGroup.add(facade);
      // Twin stubby brick towers
      for (const tx of [-9.5, 9.5]) {
        const t = new THREE.Mesh(new THREE.BoxGeometry(4.8, 17, 4.8), brickMat);
        t.position.set(tx, 8.5, -10.8);
        venueGroup.add(t);
      }
      // 3 Iconic Sky-Blue Glazed-Tile Domes!
      for (const [dx, dz, dr, dy] of [[0, -16, 4.4, 14.5], [-6.8, -17.5, 3.0, 13.8], [6.8, -17.5, 3.0, 13.8]]) {
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(dr * 0.92, dr * 0.98, 2.6, 16), mats.hospitalWhite);
        drum.position.set(dx, dy, dz);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(dr, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), domeBlue);
        dome.position.set(dx, dy + 1.2, dz);
        const finial = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.8, 8), mats.gold);
        finial.position.set(dx, dy + dr + 1.8, dz);
        venueGroup.add(drum, dome, finial);
      }
      addSignboard('PARQUE CALDERÓN · AZUAY', 'CATEDRAL NUEVA DE CUENCA', 0, 11.2, -9.3, 14, 1.7, 0, aniso);
      plantTrees(venueGroup, [[-12.5, 9.5], [12.5, 9.5], [-19, 1], [19, 1]], ['arupo', 'alder']);
      addInstancedLamps([[-14, -1], [14, -1], [-14, 16], [14, 16]]);
    } else if (v === 'laguna_quilotoa') {
      // LAGUNA DEL QUILOTOA — CRÁTER ESMERALDA
      plazaFloor.material = mats.earthJungle;
      const woodDeck = new THREE.Mesh(new THREE.BoxGeometry(44, 0.35, 28), mats.wood);
      woodDeck.position.set(0, -0.05, 7.5);
      venueGroup.add(woodDeck);
      // Giant emerald turquoise crater lake below!
      const emeraldWater = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.12, metalness: 0.65, bumpMap: waterBump, bumpScale: 0.15, envMapIntensity: 1.4 });
      activeWaterMesh = new THREE.Mesh(new THREE.CircleGeometry(36, 32), emeraldWater);
      activeWaterMesh.rotation.x = -Math.PI / 2;
      activeWaterMesh.position.set(0, -4.5, -42);
      activeWaterMesh.userData.replacedByLandmark = true;
      venueGroup.add(activeWaterMesh);
      // Surrounding volcanic crater rim peaks
      const rimMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.92 });
      for (let i = 0; i < 12; i++) {
        const a = Math.PI + (i / 11) * Math.PI;
        const px = Math.cos(a) * 44;
        const pz = -42 + Math.sin(a) * 34;
        const h = 16 + (i % 4) * 5;
        const peak = new THREE.Mesh(new THREE.ConeGeometry(12, h, 6), rimMat);
        peak.position.set(px, h / 2 - 6, pz);
        venueGroup.add(peak);
      }
      // Wooden viewpoint railing
      for (let x = -20; x <= 20; x += 2.5) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.25, 0.22), mats.wood);
        post.position.set(x, 0.62, -6.4);
        post.userData.replacedByLandmark = true;
        venueGroup.add(post);
      }
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(42, 0.18, 0.22), mats.wood);
      topRail.position.set(0, 1.2, -6.4);
      topRail.userData.replacedByLandmark = true;
      venueGroup.add(topRail);
      addSignboard('COTOPAXI · 3.914 M', 'LAGUNA DEL QUILOTOA', 0, 5.5, -7.2, 13, 1.7, 0, aniso);
    } else if (v === 'las_penas_guayaquil') {
      // LAS PEÑAS / CERRO SANTA ANA — GUAYAQUIL
      plazaFloor.material = mats.cobble;
      const houseColors = [0xfacc15, 0x38bdf8, 0xfb7185, 0x34d399, 0xfb923c, 0xa78bfa];
      for (let i = 0; i < 6; i++) {
        const z = -4 + i * 4.5;
        for (const side of [-1, 1]) {
          const hm = new THREE.MeshStandardMaterial({ color: houseColors[(i + (side > 0 ? 3 : 0)) % houseColors.length], roughness: 0.78 });
          const house = new THREE.Mesh(new THREE.BoxGeometry(8, 7 + (i % 2) * 2, 4.1), hm);
          house.position.set(side * 14.5, (7 + (i % 2) * 2) / 2, z);
          venueGroup.add(house);
        }
      }
      // Iconic blue-and-white Lighthouse at the top!
      const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 14, 14), mats.hospitalWhite);
      lhBase.position.set(0, 7, -12.5);
      const lhStripe = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.85, 3.2, 14), mats.blue);
      lhStripe.position.set(0, 9.5, -12.5);
      const lhLamp = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 2.0, 12), mats.lampGlow);
      lhLamp.position.set(0, 15.0, -12.5);
      const lhRoof = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.4, 12), mats.blue);
      lhRoof.position.set(0, 17.2, -12.5);
      venueGroup.add(lhBase, lhStripe, lhLamp, lhRoof);
      addSignboard('444 ESCALONES · GUAYAQUIL', 'LAS PEÑAS · CERRO SANTA ANA', 0, 5.2, -9.2, 14, 1.7, 0, aniso);
      addInstancedLamps([[-8.5, 0], [8.5, 0], [-8.5, 12], [8.5, 12]]);
    } else if (v === 'casa_del_arbol_banos') {
      // LA CASA DEL ÁRBOL — BAÑOS DE AGUA SANTA
      plazaFloor.material = mats.grassField;
      const bigTree = createSingleTree('alder', 0, 2.1);
      bigTree.position.set(5.5, 0, -9.5);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 3.8), mats.wood);
      cabin.position.set(5.5, 8.8, -9.5);
      const cabinRoof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.0, 4), mats.terracotta);
      cabinRoof.rotation.y = Math.PI / 4;
      cabinRoof.position.set(5.5, 11.4, -9.5);
      // Iconic "Columpio del Fin del Mundo" hanging branch & ropes!
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 7.5, 8), mats.wood);
      branch.rotation.z = Math.PI / 2;
      branch.position.set(1.2, 9.6, -9.5);
      const ropeGeo = new THREE.CylinderGeometry(0.04, 0.04, 6.2, 6);
      const r1 = new THREE.Mesh(ropeGeo, mats.whiteLine); r1.position.set(-1.6, 6.5, -9.5);
      const r2 = new THREE.Mesh(ropeGeo, mats.whiteLine); r2.position.set(-0.6, 6.5, -9.5);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 0.5), mats.wood);
      seat.position.set(-1.1, 3.4, -9.5);
      venueGroup.add(bigTree, cabin, cabinRoof, branch, r1, r2, seat);
      // Majestic volcano in the distance!
      const volc = new THREE.Mesh(new THREE.ConeGeometry(28, 36, 8), mats.stone);
      const volcLift = surroundings.liftFor(-12, -56, 30);
      volc.position.set(-12, 10 + volcLift, -56);
      const vSnow = new THREE.Mesh(new THREE.ConeGeometry(11, 14, 8), mats.snow);
      vSnow.position.set(-12, 22 + volcLift, -56);
      venueGroup.add(volc, vSnow);
      addSignboard('TUNGURAHUA · BAÑOS', 'LA CASA DEL ÁRBOL', -6.5, 5.2, -7.2, 11, 1.5, 0, aniso);
    } else if (v === 'pillaro_diablada') {
      // A1 — LA DIABLADA DE PÍLLARO (NOCHE DE ANTORCHAS Y BANDA DE PUEBLO)
      plazaFloor.material = mats.cobble;
      const stage = new THREE.Mesh(new THREE.BoxGeometry(16, 1.4, 6), mats.wood);
      stage.position.set(0, 0.7, -11.5);
      stage.castShadow = true;
      const backdrop = new THREE.Mesh(new THREE.BoxGeometry(16.5, 7.5, 0.6), new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.75 }));
      backdrop.position.set(0, 4.8, -14.2);
      venueGroup.add(stage, backdrop);
      const giantMask = createDiabloPillaroMask();
      giantMask.scale.setScalar(5.8);
      giantMask.position.set(0, 5.4, -12.6);
      venueGroup.add(giantMask);
      const torchCoords: Array<[number, number]> = [[-15.2, 2.8], [15.2, 2.8], [-15.2, 15.5], [15.2, 15.5]];
      for (const [tx, tz] of torchCoords) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 3.2, 8), mats.stone);
        pillar.position.set(tx, 1.6, tz);
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.4, 0.45, 8), mats.steel);
        bowl.position.set(tx, 3.35, tz);
        const flame = new THREE.Mesh(
          new THREE.ConeGeometry(0.45, 1.1, 8),
          new THREE.MeshBasicMaterial({ color: 0xff8c00 }),
        );
        flame.position.set(tx, 4.05, tz);
        flickeringFlames.push(flame);
        venueGroup.add(pillar, bowl, flame);
      }
      for (const az of [-3.5, 6.5, 15.0]) {
        for (let i = -5; i <= 5; i++) {
          const bulb = new THREE.Mesh(
            new THREE.SphereGeometry(0.22, 8, 8),
            new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xfacc15 : i % 3 === 1 ? 0xef4444 : 0x38bdf8 }),
          );
          bulb.position.set(i * 2.7, 7.2 - Math.abs(i) * 0.25, az);
          venueGroup.add(bulb);
        }
      }
      addSignboard('TUNGURAHUA · PATRIMONIO CULTURAL', 'DIABLADA DE PÍLLARO', 0, 9.2, -13.5, 14, 1.7, 0, aniso);
    } else if (v === 'cancha_ecuavoley') {
      // B1.1 — CANCHA DE ECUAVÓLEY DE BARRIO (RED ALTA 2.85 m)
      plazaFloor.material = mats.asphalt;
      const courtMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 });
      const court = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.08, 22.0), courtMat);
      court.position.set(0, 0.04, 4.5);
      court.receiveShadow = true;
      venueGroup.add(court);
      const borderT = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.1, 0.18), mats.whiteLine);
      borderT.position.set(0, 0.06, -6.4);
      const borderB = borderT.clone();
      borderB.position.set(0, 0.06, 15.4);
      const borderL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 22.0), mats.whiteLine);
      borderL.position.set(-9.15, 0.06, 4.5);
      const borderR = borderL.clone();
      borderR.position.set(9.15, 0.06, 4.5);
      const centerLine = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.1, 0.18), mats.whiteLine);
      centerLine.position.set(0, 0.06, 4.5);
      venueGroup.add(borderT, borderB, borderL, borderR, centerLine);
      for (const px of [-9.4, 9.4]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.2, 10), mats.steel);
        pole.position.set(px, 1.6, 4.5);
        venueGroup.add(pole);
      }
      const netMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.42, roughness: 0.9, side: THREE.DoubleSide });
      const netMesh = new THREE.Mesh(new THREE.PlaneGeometry(18.8, 0.95), netMat);
      netMesh.position.set(0, 2.45, 4.5);
      const netTape = new THREE.Mesh(new THREE.BoxGeometry(18.8, 0.12, 0.08), mats.whiteLine);
      netTape.position.set(0, 2.94, 4.5);
      venueGroup.add(netMesh, netTape);
      for (const side of [-1, 1]) {
        for (let step = 0; step < 3; step++) {
          const bench = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45 + step * 0.45, 18), mats.stone);
          bench.position.set(side * (12.8 + step * 1.45), (0.45 + step * 0.45) / 2, 4.5);
          venueGroup.add(bench);
        }
      }
      addSignboard('FERIA ARCADE · ECUADOR', 'CANCHA DE ECUAVÓLEY 3D', 0, 5.8, -10.5, 13, 1.6, 0, aniso);
      addInstancedLamps([[-12, -5], [12, -5], [-12, 14], [12, 14]]);
    } else if (v === 'bajada_coches_quito') {
      // B1.2 — CIRCUITO URBANO EN S Y L POR LAS CALLES COLONIALES DE QUITO (NO CIRCULAR)
      plazaFloor.material = mats.asphalt;

      // Calles adoquinadas oscuras + líneas amarillas discontinuas siguiendo el circuito real en L + S
      const dashMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const streetPts: Array<[number, number]> = [
        [-16.2, 16.5], [16.2, 16.5], [16.5, 7.3], [0.2, 7.3],
        [0.2, -5.0], [-16.2, -5.0], [-16.5, 16.5],
      ];
      for (let seg = 0; seg < streetPts.length - 1; seg++) {
        const [x0, z0] = streetPts[seg];
        const [x1, z1] = streetPts[seg + 1];
        const segLen = Math.hypot(x1 - x0, z1 - z0);
        const steps = Math.max(2, Math.floor(segLen / 2.6));
        const rotY = Math.atan2(x1 - x0, z1 - z0);
        for (let k = 0; k < steps; k++) {
          const t = (k + 0.5) / steps;
          const dash = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 1.3), dashMat);
          dash.position.set(x0 + (x1 - x0) * t, 0.05, z0 + (z1 - z0) * t);
          dash.rotation.y = rotY;
          venueGroup.add(dash);
        }
      }

      // Pasos cebra blancos en las esquinas clave de Quito
      for (const [zx, zz, rotY] of [
        [-8.0, 16.5, Math.PI / 2],
        [16.4, 12.0, 0],
        [8.0, 7.3, Math.PI / 2],
        [0.2, 1.5, 0],
        [-8.0, -5.0, Math.PI / 2],
        [-16.4, 6.0, 0],
      ] as Array<[number, number, number]>) {
        for (let s = -2; s <= 2; s++) {
          const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 2.0), mats.whiteLine);
          stripe.position.set(zx + (rotY === 0 ? s * 0.85 : 0), 0.055, zz + (rotY !== 0 ? s * 0.85 : 0));
          stripe.rotation.y = rotY;
          venueGroup.add(stripe);
        }
      }

      // Helper para construir casas coloniales quiteñas con balcones, zócalos, tejas y ventanas cálidas
      const addQuitoHouse = (hx: number, hz: number, w: number, h: number, d: number, wallHex: number, rotY = 0) => {
        const hg = new THREE.Group();
        hg.position.set(hx, 0, hz);
        hg.rotation.y = rotY;
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(w, h, d),
          new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.86 }),
        );
        body.position.y = h / 2;
        body.castShadow = true;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.76, 1.9, 4), mats.terracotta);
        roof.rotation.y = Math.PI / 4;
        roof.position.y = h + 0.95;
        const balcony = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.5, 0.48), mats.wood);
        balcony.position.set(0, h * 0.62, d / 2 + 0.22);
        const door = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.0, 0.14), mats.wood);
        door.position.set(0, 1.0, d / 2 + 0.05);
        hg.add(body, roof, balcony, door);
        for (const wx of [-w * 0.25, w * 0.25]) {
          const win = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.1, 0.14), mats.warmWindowGlow);
          win.position.set(wx, h * 0.72, d / 2 + 0.06);
          hg.add(win);
        }
        venueGroup.add(hg);
      };

      // BLOQUE COLONIAL A (Oeste: x -12.5..-2.6, z 3.8..12.2) — Acera + 2 casas coloniales + campanario
      const curbA = new THREE.Mesh(new THREE.BoxGeometry(9.9, 0.3, 8.4), mats.stone);
      curbA.position.set(-7.55, 0.15, 8.0);
      venueGroup.add(curbA);
      addQuitoHouse(-9.8, 6.2, 4.2, 5.4, 3.8, 0xfef3c7, 0);
      addQuitoHouse(-5.2, 9.8, 4.4, 5.8, 3.8, 0xfecdd3, Math.PI);
      const bellTower = new THREE.Mesh(new THREE.BoxGeometry(2.4, 8.8, 2.4), mats.hospitalWhite);
      bellTower.position.set(-5.2, 4.4, 6.0);
      const bellDome = new THREE.Mesh(new THREE.SphereGeometry(1.35, 12, 10), mats.terracotta);
      bellDome.position.set(-5.2, 9.0, 6.0);
      venueGroup.add(bellTower, bellDome);

      // BLOQUE COLONIAL B (Noreste: x 2.8..12.4, z -1.6..4.6) — Acera + 2 casas con balcones hacia la chicane
      const curbB = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.3, 6.2), mats.stone);
      curbB.position.set(7.6, 0.15, 1.5);
      venueGroup.add(curbB);
      addQuitoHouse(5.2, 1.5, 4.2, 5.6, 4.8, 0xe0f2fe, 0);
      addQuitoHouse(10.0, 1.5, 4.2, 6.2, 4.8, 0xfde68a, 0);

      // BLOQUE COLONIAL C (Sureste: x 4.2..12.4, z 10.0..13.0) — Cafetería y taller de coches de madera
      const curbC = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.3, 3.0), mats.stone);
      curbC.position.set(8.3, 0.15, 11.5);
      venueGroup.add(curbC);
      addQuitoHouse(6.4, 11.5, 3.6, 4.6, 2.4, 0xfed7aa, Math.PI);
      addQuitoHouse(10.4, 11.5, 3.6, 5.0, 2.4, 0xfef3c7, Math.PI);

      // FACHADAS DE LA CIUDAD EN LOS 4 BORDES EXTERIORES (verdadera ciudad colonial)
      const facadeColors = [0xfef3c7, 0xfde68a, 0xe0f2fe, 0xfecdd3, 0xf5f5f4, 0xfed7aa];
      for (let i = -3; i <= 3; i++) {
        addQuitoHouse(i * 6.4, -11.2, 5.6, 6.4 + (Math.abs(i) % 2) * 1.5, 5.0, facadeColors[(i + 6) % facadeColors.length], 0);
        addQuitoHouse(i * 6.4, 24.8, 5.6, 5.8 + (Math.abs(i) % 2) * 1.2, 5.0, facadeColors[(i + 8) % facadeColors.length], Math.PI);
      }
      for (let j = -1; j <= 2; j++) {
        addQuitoHouse(-25.0, 1.5 + j * 5.6, 5.2, 6.4, 5.0, facadeColors[(j + 4) % facadeColors.length], Math.PI / 2);
        addQuitoHouse(25.0, 1.5 + j * 5.6, 5.2, 6.4, 5.0, facadeColors[(j + 5) % facadeColors.length], -Math.PI / 2);
      }

      // Gran Arco de Meta «FIESTAS DE QUITO» sobre la avenida sur en x = -8.0, z = 16.5
      for (const pz of [13.5, 19.5]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 6.2, 10), mats.red);
        p.position.set(-8.0, 3.1, pz);
        venueGroup.add(p);
      }
      addSignboard('FIESTAS DE QUITO · CIRCUITO URBANO', 'COCHES DE MADERA', -8.0, 6.4, 16.5, 6.6, 1.25, Math.PI / 2, aniso);
      addInstancedLamps([[-12.8, 3.6], [-2.4, 12.4], [2.6, 4.8], [12.6, -1.8], [12.6, 13.2], [-19.5, -5.0], [19.5, 19.0]]);
    }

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
