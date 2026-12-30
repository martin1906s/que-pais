import * as THREE from 'three';
import { markDynamic } from './staticBatch';
import {
  createDynamicArrivalBoard,
  createMetroLiveryTexture,
  createMetroLogoMaterial,
  createMetroRouteMapMaterial,
  createMetroSignMaterial,
  type DynamicBoard,
} from './metroTextures';

export interface MetroDoorLeaf {
  mesh: THREE.Mesh;
  baseZ: number;
  dir: 1 | -1;
}

export interface MetroTrainRig {
  root: THREE.Group;
  doors: MetroDoorLeaf[];
  headlightBeams: THREE.Mesh[];
  interiorBoard: DynamicBoard;
  setDoorsOpen: (ratio: number) => void;
}

interface TrainPalette {
  liverySide: THREE.MeshStandardMaterial;
  whiteBody: THREE.MeshStandardMaterial;
  cabWhite: THREE.MeshStandardMaterial;
  redBrand: THREE.MeshStandardMaterial;
  crimsonFacet: THREE.MeshStandardMaterial;
  scarletFacet: THREE.MeshStandardMaterial;
  floor: THREE.MeshStandardMaterial;
  darkTrim: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  windshield: THREE.MeshStandardMaterial;
  seatBlue: THREE.MeshStandardMaterial;
  seatRed: THREE.MeshStandardMaterial;
  stainless: THREE.MeshStandardMaterial;
  steelWheel: THREE.MeshStandardMaterial;
  tactileYellow: THREE.MeshStandardMaterial;
  ceilingLed: THREE.MeshBasicMaterial;
  headlight: THREE.MeshBasicMaterial;
  taillight: THREE.MeshBasicMaterial;
  beam: THREE.MeshBasicMaterial;
  logoBadge: THREE.MeshBasicMaterial;
  destBar: THREE.MeshBasicMaterial;
  routeMap: THREE.MeshBasicMaterial;
}

function createTrainPalette(): TrainPalette {
  const liveryTex = createMetroLiveryTexture();
  return {
    liverySide: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      ...(liveryTex ? { map: liveryTex } : {}),
      roughness: 0.25,
      metalness: 0.24,
    }),
    whiteBody: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.22 }),
    cabWhite: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.2, metalness: 0.28 }),
    redBrand: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.28, metalness: 0.25 }),
    crimsonFacet: new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.3, metalness: 0.22 }),
    scarletFacet: new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, metalness: 0.2 }),
    floor: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.08 }),
    darkTrim: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.45 }),
    glass: new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.06,
      metalness: 0.82,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
    windshield: new THREE.MeshStandardMaterial({
      color: 0x020617,
      roughness: 0.06,
      metalness: 0.94,
      transparent: true,
      opacity: 0.88,
    }),
    seatBlue: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.62, metalness: 0.08 }),
    seatRed: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.62, metalness: 0.08 }),
    stainless: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.9 }),
    steelWheel: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.88 }),
    tactileYellow: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.48, metalness: 0.08 }),
    ceilingLed: new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
    headlight: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    taillight: new THREE.MeshBasicMaterial({ color: 0xef4444 }),
    beam: new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
    logoBadge: createMetroLogoMaterial(),
    destBar: createMetroSignMaterial('#090d16', '#f59e0b', '02 · EL LABRADOR', 'METRO DE QUITO · L1', 0xf59e0b, '#fde68a'),
    routeMap: createMetroRouteMapMaterial(-1),
  };
}

function addBogieWheels(car: THREE.Group, pal: TrainPalette, carLen: number): void {
  const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.14, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const bz of [-carLen * 0.3, carLen * 0.3]) {
    const bogieFrame = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.32, 1.85), pal.darkTrim);
    bogieFrame.position.set(0, 0.28, bz);
    car.add(bogieFrame);
    for (const wz of [-0.62, 0.62]) {
      for (const wx of [-0.72, 0.72]) {
        const wheel = new THREE.Mesh(wheelGeo, pal.steelWheel);
        wheel.position.set(wx, 0.22, bz + wz);
        car.add(wheel);
      }
    }
  }
}

function addPantograph(car: THREE.Group, pal: TrainPalette): void {
  const panto = new THREE.Group();
  panto.position.set(0, 4.06, 0);
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 1.3), pal.darkTrim);
  const armLow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.65, 0.08), pal.redBrand);
  armLow.position.set(0, 0.32, -0.22);
  armLow.rotation.x = 0.55;
  const armHigh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.65, 0.08), pal.stainless);
  armHigh.position.set(0, 0.68, 0.08);
  armHigh.rotation.x = -0.62;
  const collector = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.06, 0.18), pal.steelWheel);
  collector.position.set(0, 0.9, 0.36);
  panto.add(base, armLow, armHigh, collector);
  car.add(panto);
}

function addAerodynamicCab(
  car: THREE.Group,
  pal: TrainPalette,
  carLen: number,
  endSign: 1 | -1,
  headlightBeams: THREE.Mesh[],
): void {
  const cab = new THREE.Group();
  cab.position.z = endSign * (carLen * 0.5);

  // Sloped wedge aerodynamic nose
  const noseBase = new THREE.Mesh(new THREE.BoxGeometry(3.12, 1.08, 1.35), pal.cabWhite);
  noseBase.position.set(0, 1.1, endSign * 0.58);
  const noseSlope = new THREE.Mesh(new THREE.BoxGeometry(3.02, 0.62, 1.25), pal.cabWhite);
  noseSlope.position.set(0, 1.56, endSign * 0.55);
  noseSlope.rotation.x = endSign * 0.34;
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.36, 0.42), pal.darkTrim);
  bumper.position.set(0, 0.56, endSign * 1.18);

  // Faceted crimson/scarlet Andean mountain skirt across the front nose
  const facetL = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.56, 1.38), pal.crimsonFacet);
  facetL.position.set(-1.0, 0.96, endSign * 0.6);
  const facetC = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.68, 1.4), pal.scarletFacet);
  facetC.position.set(0, 1.04, endSign * 0.62);
  const facetR = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.56, 1.38), pal.redBrand);
  facetR.position.set(1.0, 0.96, endSign * 0.6);

  const noseBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.56), pal.logoBadge);
  noseBadge.position.set(0, 1.36, endSign * 1.31);
  if (endSign < 0) noseBadge.rotation.y = Math.PI;

  const windshieldMask = new THREE.Mesh(new THREE.BoxGeometry(2.98, 2.02, 0.2), pal.darkTrim);
  windshieldMask.position.set(0, 2.7, endSign * 0.8);
  windshieldMask.rotation.x = endSign * -0.38;
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.68, 1.56, 0.16), pal.windshield);
  windshield.position.set(0, 2.64, endSign * 0.86);
  windshield.rotation.x = endSign * -0.38;

  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(3.04, 0.34, 1.05), pal.cabWhite);
  cabRoof.position.set(0, 3.74, endSign * 0.36);

  const destBar = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.32, 0.16), pal.destBar);
  destBar.position.set(0, 3.46, endSign * 0.72);
  if (endSign < 0) destBar.rotation.y = Math.PI;

  const lampMat = endSign > 0 ? pal.headlight : pal.taillight;
  for (const lx of [-1.06, 1.06]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.22, 0.16), lampMat);
    lamp.position.set(lx, 1.02, endSign * 1.28);
    cab.add(lamp);

    if (endSign > 0) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.75, 16.0, 12, 1, true), pal.beam);
      cone.rotation.x = -Math.PI / 2;
      cone.position.set(lx, 1.02, 9.2);
      cab.add(cone);
      headlightBeams.push(cone);
    }
  }

  cab.add(noseBase, noseSlope, bumper, facetL, facetC, facetR, noseBadge, windshieldMask, windshield, cabRoof, destBar);
  car.add(cab);
}

function addCarInterior(car: THREE.Group, pal: TrainPalette, carLen: number, carIdx: number): void {
  // Yellow safety strips near both openable doorway zones
  for (const sx of [-1.36, 1.36]) {
    const doorThreshold = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 1.65), pal.tactileYellow);
    doorThreshold.position.set(sx, 0.74, 0);
    car.add(doorThreshold);
  }

  // Ergonomic longitudinal seats (priority red near front cab)
  for (const sx of [-1.14, 1.14]) {
    for (const sz of [-2.25, 2.25]) {
      const isPriority = carIdx === 0 && sz < 0;
      const mat = isPriority ? pal.seatRed : pal.seatBlue;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.46, 2.15), mat);
      seat.position.set(sx, 0.96, sz);
      const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.62, 2.15), mat);
      backrest.position.set(sx + (sx > 0 ? 0.25 : -0.25), 1.44, sz);
      car.add(seat, backrest);
    }
    const horizRail = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, carLen - 0.55, 6), pal.stainless);
    horizRail.rotation.x = Math.PI / 2;
    horizRail.position.set(sx * 0.56, 2.95, 0);
    car.add(horizRail);
    for (const hz of [-2.6, -1.3, 0, 1.3, 2.6]) {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.015, 6, 10), pal.seatRed);
      strap.position.set(sx * 0.56, 2.74, hz);
      car.add(strap);
    }
  }

  for (const pz of [-2.2, 0, 2.2]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 3.1, 6), pal.stainless);
    pole.position.set(0, 2.26, pz);
    car.add(pole);
  }
}

/**
 * Builds an articulated real-scale 6-car Metro de Quito CAF UT train.
 * Reuse with `includeInterior: false` for the opposite-track passing train.
 */
export function buildMetroTrainRig(options: { includeInterior: boolean }): MetroTrainRig {
  const root = new THREE.Group();
  root.name = options.includeInterior ? 'MetroDeQuito_CAF_Inneo_MQ117' : 'MetroDeQuito_PassingTrain';

  const pal = createTrainPalette();
  const interiorBoard = createDynamicArrivalBoard(
    'ESTACIÓN: SAN FRANCISCO',
    'PRÓXIMA: LA CAROLINA · LÍNEA 1',
    '#22c55e',
  );
  const doors: MetroDoorLeaf[] = [];
  const headlightBeams: THREE.Mesh[] = [];

  const carCount = 6;
  const carLen = 7.4;
  const carPitch = 7.9;
  const startZ = -((carCount - 1) * carPitch) * 0.5;

  for (let i = 0; i < carCount; i++) {
    const carZ = startZ + i * carPitch;
    const car = new THREE.Group();
    car.position.z = carZ;

    const floor = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.34, carLen), pal.floor);
    floor.position.y = 0.56;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.18, 0.28, carLen), pal.whiteBody);
    roof.position.y = 3.92;
    const hvac = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.24, 2.8), pal.darkTrim);
    hvac.position.y = 4.18;
    car.add(floor, roof, hvac);

    addBogieWheels(car, pal, carLen);
    if (i === 1 || i === 4) addPantograph(car, pal);

    for (const lx of [-0.68, 0.68]) {
      const roofLed = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, carLen - 0.55), pal.ceilingLed);
      roofLed.position.set(lx, 3.74, 0);
      car.add(roofLed);
    }

    for (const sx of [-1.52, 1.52]) {
      const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.18, carLen - 0.04), pal.liverySide);
      lowerWall.position.set(sx, 1.24, 0);
      const upperHeader = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, carLen - 0.04), pal.whiteBody);
      upperHeader.position.set(sx, 3.6, 0);
      car.add(lowerWall, upperHeader);

      for (const wz of [-2.25, 2.25]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.6, 2.48), pal.glass);
        win.position.set(sx, 2.62, wz);
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.6, 0.12), pal.darkTrim);
        mullion.position.set(sx, 2.62, wz * 0.6);
        car.add(win, mullion);
      }

      if (options.includeInterior) {
        const mapStrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 3.8), pal.routeMap);
        mapStrip.position.set(sx > 0 ? sx - 0.08 : sx + 0.08, 3.55, 0);
        car.add(mapStrip);
      }

      for (const dir of [-1, 1] as const) {
        const baseZ = dir * 0.39;
        const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.48, 0.74), pal.glass);
        doorLeaf.position.set(sx * 1.02, 2.02, baseZ);
        const doorLower = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.04, 0.74), pal.whiteBody);
        doorLower.position.set(0, -0.74, 0);
        const doorRed = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.74), pal.redBrand);
        doorRed.position.set(0, -1.0, 0);
        doorLeaf.add(doorLower, doorRed);
        doors.push({ mesh: doorLeaf, baseZ, dir });
        car.add(doorLeaf);
      }
    }

    if (options.includeInterior) {
      addCarInterior(car, pal, carLen, i);
      // Hanging live LED display at each end of the central passenger cars
      if (i === 2 || i === 3) {
        const ledPanel = markDynamic(new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.34, 0.08), interiorBoard.material));
        ledPanel.position.set(0, 3.32, i === 2 ? -2.9 : 2.9);
        car.add(ledPanel);
      }
    }

    if (i === 0 || i === carCount - 1) {
      addAerodynamicCab(car, pal, carLen, i === carCount - 1 ? 1 : -1, headlightBeams);
    }

    if (i < carCount - 1) {
      const bellows = new THREE.Mesh(new THREE.BoxGeometry(2.68, 3.12, 0.56), pal.darkTrim);
      bellows.position.set(0, 2.24, carZ + carPitch * 0.5);
      root.add(bellows);
    }

    root.add(car);
  }

  for (const door of doors) markDynamic(door.mesh);
  for (const beam of headlightBeams) markDynamic(beam);

  return {
    root,
    doors,
    headlightBeams,
    interiorBoard,
    setDoorsOpen: (ratio: number) => {
      const clamped = Math.max(0, Math.min(1, ratio));
      const slide = clamped * 0.72;
      for (let i = 0; i < doors.length; i++) {
        doors[i].mesh.position.z = doors[i].baseZ + doors[i].dir * slide;
      }
    },
  };
}
