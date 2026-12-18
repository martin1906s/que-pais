import * as THREE from 'three';
import type { EraDefinition, VenueTheme } from '../types';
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

  const mats = {
    cobble: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: cobble.map,
      bumpMap: cobble.bumpMap,
      bumpScale: 0.13,
      roughness: 0.72,
      metalness: 0.08,
      envMapIntensity: 0.85,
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
      roughness: 0.1,
      metalness: 0.72,
      envMapIntensity: 1.35,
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
      map: terracottaTex.map,
      bumpMap: terracottaTex.bumpMap,
      bumpScale: 0.11,
      roughness: 0.78,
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
      color: 0xc8bfa9,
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

  // Subtle Curb Border around Main Arena Floor (top at y = -0.02, strictly below plazaFloor at y = 0)
  const plazaCurb = new THREE.Mesh(new THREE.BoxGeometry(53.4, 0.16, 43.4), mats.stone);
  plazaCurb.position.set(0, -0.1, 5);
  plazaCurb.receiveShadow = true;
  group.add(plazaCurb);

  // Main Playable Arena Floor
  const plazaFloor = new THREE.Mesh(new THREE.PlaneGeometry(52, 42), mats.cobble);
  plazaFloor.rotation.x = -Math.PI / 2;
  plazaFloor.position.set(0, 0, 5);
  plazaFloor.receiveShadow = true;
  group.add(plazaFloor);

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
  let stadiumCrowd: THREE.InstancedMesh | null = null;
  let stadiumCrowdHeads: THREE.InstancedMesh | null = null;
  let stadiumCrowdBase: Array<{ x: number; y: number; z: number; phase: number }> = [];
  let stadiumScoreMesh: THREE.Mesh | null = null;
  let currentVenue: VenueTheme | null = null;

  const clearVenue = () => {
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
    stadiumCrowd = null;
    stadiumCrowdHeads = null;
    stadiumCrowdBase = [];
    stadiumScoreMesh = null;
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

  // Multi-tier organic trees with per-instance scale & foliage color variation
  const addInstancedTrees = (
    coords: Array<[number, number]>,
    palm = false,
    foliageHex = 0x2d6838,
  ) => {
    if (coords.length === 0) return;
    const trunkGeo = palm
      ? new THREE.CylinderGeometry(0.14, 0.27, 5.6, 8)
      : new THREE.CylinderGeometry(0.22, 0.36, 2.8, 8);
    const crownLowGeo = palm
      ? new THREE.ConeGeometry(2.4, 1.15, 8)
      : new THREE.DodecahedronGeometry(1.9, 1);
    const crownTopGeo = palm
      ? new THREE.ConeGeometry(1.75, 1.0, 8)
      : new THREE.DodecahedronGeometry(1.35, 1);

    const foliageMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86 });
    const trunks = new THREE.InstancedMesh(trunkGeo, mats.wood, coords.length);
    const crownsLow = new THREE.InstancedMesh(crownLowGeo, foliageMat, coords.length);
    const crownsTop = new THREE.InstancedMesh(crownTopGeo, foliageMat, coords.length);
    trunks.castShadow = true;
    crownsLow.castShadow = true;

    const dummy = new THREE.Object3D();
    const baseCol = new THREE.Color(foliageHex);
    const colTmp = new THREE.Color();

    coords.forEach(([x, z], idx) => {
      const sc = 0.86 + ((idx * 37) % 10) * 0.032;
      dummy.position.set(x, (palm ? 2.8 : 1.4) * sc, z);
      dummy.rotation.set(0, idx * 0.9, palm ? (idx % 2 === 0 ? 0.05 : -0.05) : 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(x, (palm ? 5.45 : 3.25) * sc, z);
      dummy.scale.set(sc * 1.05, sc * 0.92, sc * 1.05);
      dummy.updateMatrix();
      crownsLow.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(x + (palm ? 0 : 0.35), (palm ? 6.05 : 4.35) * sc, z - (palm ? 0 : 0.25));
      dummy.scale.set(sc * 0.92, sc * 0.95, sc * 0.92);
      dummy.updateMatrix();
      crownsTop.setMatrixAt(idx, dummy.matrix);

      colTmp.copy(baseCol).offsetHSL(((idx % 5) - 2) * 0.012, 0.02, ((idx % 3) - 1) * 0.045);
      crownsLow.setColorAt(idx, colTmp);
      colTmp.offsetHSL(0.008, 0.02, 0.06);
      crownsTop.setColorAt(idx, colTmp);
    });
    trunks.instanceMatrix.needsUpdate = true;
    crownsLow.instanceMatrix.needsUpdate = true;
    crownsTop.instanceMatrix.needsUpdate = true;
    if (crownsLow.instanceColor) crownsLow.instanceColor.needsUpdate = true;
    if (crownsTop.instanceColor) crownsTop.instanceColor.needsUpdate = true;
    venueGroup.add(trunks, crownsLow, crownsTop);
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
      const m = new THREE.Mesh(
        new THREE.ConeGeometry(p.r, p.h, 18),
        idx % 2 === 0 ? farMat : ridgeMat,
      );
      m.position.set(p.x, p.h * 0.45 - 3, p.z);
      m.rotation.y = idx * 0.7;
      m.scale.set(1.45, 0.92, 0.9);
      venueGroup.add(m);

      // Secondary shoulder ridge for natural Andean mountain silhouette
      const shoulder = new THREE.Mesh(
        new THREE.ConeGeometry(p.r * 0.72, p.h * 0.68, 14),
        ridgeMat,
      );
      shoulder.position.set(p.x + (idx % 2 === 0 ? 12 : -12), p.h * 0.3 - 3, p.z + 5);
      shoulder.scale.set(1.3, 0.85, 0.85);
      venueGroup.add(shoulder);

      if (p.snow) {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(p.r * 0.32, p.h * 0.32, 18), mats.snow);
        cap.position.set(p.x, p.h * 0.76 - 3, p.z);
        cap.rotation.y = idx * 0.7;
        cap.scale.set(1.45, 0.92, 0.9);
        venueGroup.add(cap);
      }
    });

    if (panecillo) {
      const hill = new THREE.Mesh(
        new THREE.ConeGeometry(18, 13.5, 14),
        new THREE.MeshStandardMaterial({ color: 0x456b4d, roughness: 0.92 }),
      );
      hill.position.set(-16, 5.8, -42);
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.7, 3.6, 10), mats.stone);
      ped.position.set(-16, 13.2, -42);
      const statue = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.8, 8), mats.steel);
      statue.position.set(-16, 16.0, -42);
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

      // Flanking Colonial Quito Houses Framing the Plaza (depth & urban realism!)
      [-28.5, 28.5].forEach((sideX) => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(6.5, 8.2, 34), mats.warmStucco);
        wing.position.set(sideX, 4.1, 4);
        const wingRoof = new THREE.Mesh(new THREE.BoxGeometry(7.3, 0.7, 35), mats.terracotta);
        wingRoof.position.set(sideX, 8.5, 4);
        venueGroup.add(wing, wingRoof);
      });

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
      addInstancedTrees([[-20, 18], [20, 18], [-21, -4], [21, -4]], false, 0x2f683a);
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
      addInstancedTrees([[-22, 16], [22, 16], [-22, -2], [22, -2]], false, 0x2c6336);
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

      const seawall = new THREE.Mesh(new THREE.BoxGeometry(52, 0.95, 1.25), mats.stone);
      seawall.position.set(0, 0.48, 15.8);
      venueGroup.add(seawall);

      [-10, -4, 0, 5, 11].forEach((cx, i) => {
        const crossG = new THREE.Group();
        crossG.position.set(cx, 0.25, 18.8 + (i % 2) * 1.6);
        const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 1.8), mats.wood);
        const hBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.24), mats.wood);
        hBar.position.z = -0.35;
        crossG.add(vBar, hBar);
        venueGroup.add(crossG);
      });

      addInstancedTrees([[-19, -2], [19, -2], [-19, 13], [19, 13]], true, 0x2c7840);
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

      addInstancedTrees(
        [
          [-22, -4], [-22, 6], [-22, 16], [22, -4], [22, 6], [22, 16],
          [-12, 21], [12, 21], [-26, -14], [26, -14],
        ],
        false,
        0x1d5c28,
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
      addInstancedTrees([[-21, 5], [21, 5], [-19, -5], [19, -5]], false, 0x355740);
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

      addInstancedTrees([[-19, -2], [19, -2], [-18, 14], [18, 14]], true, 0x267e36);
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

      addInstancedTrees([[-20, -2], [-20, 8], [20, -2], [20, 8]], false, 0x1b4d32);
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
      addInstancedTrees([[-20, -2], [20, -2], [-20, 16], [20, 16]], false, 0x2a6646);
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

      addSignboard('SEÑAL EN VIVO', 'ESTUDIOS CANAL 10 · FICCIÓN', 0, 8.2, -8.1, 14, 1.9, 0, aniso);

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

      addSignboard('PARQUE BICENTENARIO · NOCHE DE APAGONES', 'FESTIVAL ANDINO · LOS PARARRAYOS', 0, 7.8, -13.8, 15, 2.0, 0, aniso);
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

      addInstancedTrees([[-21, 0], [21, 0], [-21, 15], [21, 15]], true, 0x267e36);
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
    }
  };

  return {
    group,
    beaconLight,
    updateEraVisuals: (era: EraDefinition, aniso: number) => {
      if (activeSkyTex) {
        activeSkyTex.dispose();
      }
      activeSkyTex = createSkyDomeTexture(era.skyHex, era.fogHex);
      skyDomeMat.map = activeSkyTex;
      skyDomeMat.needsUpdate = true;

      if (currentVenue !== era.venue) {
        buildVenue(era, aniso);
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
        const flip = Math.sin(elapsed * 12) > 0;
        sirenLights.forEach((mesh, idx) => {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity = (idx % 2 === 0 ? flip : !flip) ? 2.0 : 0.2;
        });
      }

      if (flickeringFlames.length > 0) {
        flickeringFlames.forEach((f, idx) => {
          f.scale.setScalar(0.88 + Math.sin(elapsed * 11 + idx * 1.7) * 0.16);
        });
      }

      mats.lampGlow.emissiveIntensity = isBlackoutDark
        ? 0.08 + Math.max(0, Math.sin(elapsed * 14)) * 0.25
        : 0.72;
      beaconLight.intensity = isBlackoutDark ? 3.4 + Math.sin(elapsed * 8) * 0.8 : 0;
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
