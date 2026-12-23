import * as THREE from 'three';
import { createCondor, createDog, createGuineaPig, createPigeon, createTortoise } from './fauna';
import type { PetId } from '../types';

/**
 * Constructores PBR 3D detallados para los activos de la expansión:
 * - 4 Mascotas Ecuatorianas 3D (Firulais, Tortuga de Galápagos, Cóndor Andino, Cuy Tricolor)
 * - Coche de Madera quiteño con ruedas giratorias
 * - Máscara tradicional de la Diablada de Píllaro
 * - Puesto de comida típica ecuatoriana (hornado, encebollado, empanadas, maito)
 */

export interface PetRig3D {
  root: THREE.Group;
  petId: PetId;
  wingL?: THREE.Object3D;
  wingR?: THREE.Object3D;
  tail?: THREE.Object3D;
}

export function createPetMesh3D(petId: PetId): PetRig3D | null {
  if (petId === 'none') return null;

  if (petId === 'firulais') {
    const dog = createDog();
    return { root: dog.root, petId, tail: dog.tail };
  }

  if (petId === 'tortuga') {
    return { root: createTortoise(0, true).root, petId };
  }

  if (petId === 'condor') {
    const condor = createCondor();
    return { root: condor.root, petId, wingL: condor.wingL, wingR: condor.wingR };
  }

  return { root: createGuineaPig().root, petId };
}

export function createCocheMaderaMesh(accentHex = 0xdc2626, dorsalNumber?: number): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.78 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.8 });
  const paintMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.45 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.14, 2.05), woodMat);
  deck.position.set(0, 0.3, 0);
  deck.castShadow = true;
  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.16), darkWood);
  seatBack.position.set(0, 0.56, -0.45);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.34, 0.52), paintMat);
  nose.position.set(0, 0.46, 0.82);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 0.24), yellowMat);
  stripe.position.set(0, 0.64, 0.82);
  const steerBar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.85, 8), darkWood);
  steerBar.rotation.z = Math.PI / 2;
  steerBar.position.set(0, 0.74, 0.56);
  g.add(deck, seatBack, nose, stripe, steerBar);

  // Dorsal number plate painted on hood (4.1)
  if (typeof dorsalNumber === 'number' && typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#fefce8';
      ctx.beginPath();
      ctx.arc(64, 64, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 66px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(dorsalNumber), 64, 68);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.46),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true }),
    );
    plate.rotation.x = -Math.PI / 2;
    plate.position.set(0, 0.69, 0.82);
    g.add(plate);
  }

  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14);
  const wheelPositions: Array<[number, number]> = [
    [-0.6, 0.68],
    [0.6, 0.68],
    [-0.6, -0.68],
    [0.6, -0.68],
  ];
  for (const [wx, wz] of wheelPositions) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.24, wz);
    w.name = 'bike_wheel';
    for (const turn of [0, Math.PI / 2]) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.15, 0.028), yellowMat);
      spoke.rotation.y = turn;
      w.add(spoke);
    }
    g.add(w);
    wheels.push(w);
  }

  const steering = new THREE.Group();
  steering.position.set(0, 0.8, 0.08);
  steering.rotation.x = -0.45;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.028, 8, 20), tireMat);
  const hub = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.035, 0.03), darkWood);
  steering.add(ring, hub);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 8), darkWood);
  column.position.set(0, 0.6, 0.23);
  column.rotation.x = -0.65;
  g.add(steering, column);
  g.userData = { wheels, steering, kind: 'kart' };
  return g;
}

export function createDiabloPillaroMask(): THREE.Group {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.5, roughness: 0.35 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });

  const face = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), redMat);
  face.scale.set(1.0, 1.12, 0.85);
  const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.42, 8), goldMat);
  hornL.position.set(-0.22, 0.28, 0);
  hornL.rotation.z = 0.48;
  const hornR = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.42, 8), goldMat);
  hornR.position.set(0.22, 0.28, 0);
  hornR.rotation.z = -0.48;
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), goldMat);
  eyeL.position.set(-0.09, 0.05, 0.21);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), goldMat);
  eyeR.position.set(0.09, 0.05, 0.21);
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.07, 0.06), whiteMat);
  teeth.position.set(0, -0.12, 0.21);
  g.add(face, hornL, hornR, eyeL, eyeR, teeth);
  return g;
}

export function createFoodStallMesh(dishTitle: string, accentHex = 0xf59e0b): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.65, roughness: 0.35 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.45 });
  const yMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 });
  const bMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.6 });
  const rMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 });

  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.0, 1.15), woodMat);
  counter.position.set(0, 0.5, 0);
  counter.castShadow = true;
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.1, 1.25), steelMat);
  top.position.set(0, 1.04, 0);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.3, 12), steelMat);
  pot.position.set(-0.45, 1.24, 0);
  const dishGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 10, 8),
    new THREE.MeshBasicMaterial({ color: accentHex }),
  );
  dishGlow.scale.set(1.1, 0.45, 1.1);
  dishGlow.position.set(-0.45, 1.38, 0);
  g.add(counter, top, pot, dishGlow);

  for (const [px, pz] of [[-1.08, -0.52], [1.08, -0.52], [-1.08, 0.52], [1.08, 0.52]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.35, 6), poleMat);
    pole.position.set(px, 1.18, pz);
    g.add(pole);
  }
  const awningY = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.14, 1.55), yMat);
  awningY.position.set(0, 2.42, 0);
  awningY.rotation.x = 0.14;
  const awningB = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.12, 0.22), bMat);
  awningB.position.set(0, 2.3, 0.72);
  const awningR = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.1, 0.14), rMat);
  awningR.position.set(0, 2.22, 0.76);
  g.add(awningY, awningB, awningR);

  // Canvas sign with dish name
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 56);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(dishTitle.toUpperCase(), 128, 33);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 0.52),
    new THREE.MeshBasicMaterial({ map: tex }),
  );
  sign.position.set(0, 1.98, 0.62);
  g.add(sign);

  return g;
}

export interface PigeonRig3D {
  root: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
}

/** 3.1 Quito Plaza Pigeon (pecks on cobblestones, bursts into flight when approached) */
export function createPigeonMesh(): PigeonRig3D {
  const { root, wingL, wingR } = createPigeon();
  wingL.scale.x = 0.28;
  wingR.scale.x = 0.28;
  return { root, wingL, wingR };
}

/** 3.1 Street vendor cart: Espumilla Quiteña & Helados de Paila */
export function createEspumillaCartMesh(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 });
  const espumillaMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.42 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.25, metalness: 0.78 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });

  // Cart box
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.72, 0.82), creamMat);
  box.position.y = 0.72;
  box.castShadow = true;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.1, 0.88), woodMat);
  trim.position.y = 1.08;
  g.add(box, trim);

  // Two large wheels
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.08, 14);
  const wL = new THREE.Mesh(wheelGeo, wheelMat);
  wL.rotation.x = Math.PI / 2;
  wL.position.set(-0.42, 0.34, 0.45);
  const wR = new THREE.Mesh(wheelGeo, wheelMat);
  wR.rotation.x = Math.PI / 2;
  wR.position.set(0.42, 0.34, 0.45);
  g.add(wL, wR);

  // Brass paila + pink espumilla dome!
  const paila = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.14, 14), brassMat);
  paila.position.set(-0.24, 1.18, 0);
  const espumilla = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
    espumillaMat,
  );
  espumilla.position.set(-0.24, 1.24, 0);
  g.add(paila, espumilla);

  // Ice cream cones stack on right side
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 });
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 8), coneMat);
    cone.rotation.x = Math.PI;
    cone.position.set(0.26 + i * 0.13, 1.24, 0.08);
    g.add(cone);
  }

  // Striped colorful umbrella
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.55, 8), woodMat);
  pole.position.set(0, 1.82, -0.1);
  const umbrella = new THREE.Mesh(
    new THREE.ConeGeometry(1.15, 0.42, 12),
    new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.55 }),
  );
  umbrella.position.set(0, 2.58, -0.1);
  umbrella.castShadow = true;
  g.add(pole, umbrella);

  return g;
}

/** 3.3 Hand-held waving Ecuadorian Tricolor Flag for quick emote */
export function createHandTricolorFlagMesh(): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.02, 0.92, 8),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 }),
  );
  pole.position.set(0, 0.36, 0);
  const yBand = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.2, 0.018),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 }),
  );
  yBand.position.set(0.29, 0.71, 0);
  const bBand = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.1, 0.018),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 }),
  );
  bBand.position.set(0.29, 0.56, 0);
  const rBand = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.1, 0.018),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 }),
  );
  rBand.position.set(0.29, 0.46, 0);
  g.add(pole, yBand, bBand, rBand);
  return g;
}

/** 2.3 Street Fire Hydrant (sprays water jet when hit with VOZ/USAR) */
export function createFireHydrantMesh(): THREE.Group {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.35 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.75 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.14, 12), redMat);
  base.position.y = 0.07;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.66, 12), redMat);
  body.position.y = 0.44;
  body.castShadow = true;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), redMat);
  dome.position.y = 0.77;
  const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 6), silverMat);
  nut.position.y = 0.96;
  const nozzleL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 10), silverMat);
  nozzleL.rotation.z = Math.PI / 2;
  nozzleL.position.set(-0.2, 0.58, 0);
  const nozzleR = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 10), silverMat);
  nozzleR.rotation.z = Math.PI / 2;
  nozzleR.position.set(0.2, 0.58, 0);
  g.add(base, body, dome, nut, nozzleL, nozzleR);
  return g;
}

/** 2.3 Camaretas / Voladores Fireworks Crate (distracts guards when lit!) */
export function createFireworksCrateMesh(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.82 });
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.52, 0.76), woodMat);
  crate.position.y = 0.26;
  crate.castShadow = true;
  g.add(crate);
  const colors = [0xfacc15, 0x1d4ed8, 0xdc2626, 0xf97316, 0x22c55e];
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const rocket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.48, 8),
      new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.4 }),
    );
    rocket.position.set(Math.cos(ang) * 0.18, 0.62, Math.sin(ang) * 0.18);
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.07, 0.16, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.3 }),
    );
    tip.position.set(Math.cos(ang) * 0.18, 0.92, Math.sin(ang) * 0.18);
    g.add(rocket, tip);
  }
  return g;
}

/** Floating 3D Health Bar above every enemy */
export function createEnemyHealthBar(): {
  group: THREE.Group;
  fill: THREE.Mesh;
  fillMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.96, 0.14),
    new THREE.MeshBasicMaterial({ color: 0x09090b, side: THREE.DoubleSide }),
  );
  const fillMat = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide });
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.09), fillMat);
  fill.position.z = 0.01;
  group.add(bg, fill);
  group.position.set(0, 2.38, 0);
  return { group, fill, fillMat };
}

/** 1.2 DSLR Press Camera for Street Photographer NPC */
export function createCameraPropMesh(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4, metalness: 0.5 });
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.8 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.14), bodyMat);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.14, 12), bodyMat);
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, 0, 0.11);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.02, 12), lensMat);
  glass.rotation.x = Math.PI / 2;
  glass.position.set(0, 0, 0.18);
  const flash = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.05, 0.04),
    new THREE.MeshBasicMaterial({ color: 0xfef08a }),
  );
  flash.position.set(0.06, 0.1, 0.04);
  g.add(body, lens, glass, flash);
  return g;
}

/** 1.4 Acoustic Guitar for Street Musicians */
export function createStreetGuitarMesh(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.45 });
  const neckMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.6 });
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x1c1917 });
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.09, 14), woodMat);
  lower.rotation.x = Math.PI / 2;
  const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.09, 14), woodMat);
  upper.rotation.x = Math.PI / 2;
  upper.position.y = 0.24;
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.1, 12), holeMat);
  hole.rotation.x = Math.PI / 2;
  hole.position.y = 0.12;
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.56, 0.04), neckMat);
  neck.position.y = 0.56;
  g.add(lower, upper, hole, neck);
  return g;
}

/** 1.1 Riot Shield for Shield Guard enemy archetype */
export function createRiotShieldMesh(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.6,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.15,
    metalness: 0.2,
    transparent: true,
    opacity: 0.65,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.05, 0.06), bodyMat);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.07), visorMat);
  visor.position.y = 0.26;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.075), stripeMat);
  stripe.position.y = -0.14;
  g.add(plate, visor, stripe);
  return g;
}

export interface DroneRig3D {
  root: THREE.Group;
  rotors: THREE.Mesh[];
  beam: THREE.Mesh;
}

/** 1.1 Hovering Surveillance Drone for modern eras (2010–2025) */
export function createSurveillanceDroneMesh(): DroneRig3D {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.3, metalness: 0.7 });
  const redGlow = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const rotorMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.75 });

  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.16, 12), bodyMat);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), redGlow);
  eye.position.set(0, -0.06, 0.24);
  root.add(hull, eye);

  const rotors: THREE.Mesh[] = [];
  for (const [ax, az] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.05, 0.06), bodyMat);
    arm.position.set(ax * 0.5, 0.02, az * 0.5);
    arm.rotation.y = Math.atan2(ax, az);
    const rotor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.02, 0.06), rotorMat);
    rotor.position.set(ax, 0.08, az);
    root.add(arm, rotor);
    rotors.push(rotor);
  }

  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(1.45, 2.7, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beam.position.set(0, -1.4, 0);
  root.add(beam);

  return { root, rotors, beam };
}

export interface GlidePonchoRig3D {
  root: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  tail: THREE.Mesh;
}

/** A1 — Billowy Andean Poncho/Cape that opens & flutters during Double-Jump Glide */
export function createGlidePonchoMesh(): GlidePonchoRig3D {
  const root = new THREE.Group();
  const clothMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a8a,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const trimY = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45, side: THREE.DoubleSide });
  const trimR = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, side: THREE.DoubleSide });

  const wingGeo = new THREE.BoxGeometry(0.72, 0.04, 0.92);
  const wingL = new THREE.Mesh(wingGeo, clothMat);
  wingL.position.set(-0.46, 0.02, -0.22);
  const bandL = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.045, 0.14), trimY);
  bandL.position.set(0, 0, -0.38);
  wingL.add(bandL);

  const wingR = new THREE.Mesh(wingGeo, clothMat);
  wingR.position.set(0.46, 0.02, -0.22);
  const bandR = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.045, 0.14), trimY);
  bandR.position.set(0, 0, -0.38);
  wingR.add(bandR);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.04, 0.95), clothMat);
  tail.position.set(0, -0.02, -0.52);
  const tailTrim = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.045, 0.14), trimR);
  tailTrim.position.set(0, 0, -0.4);
  tail.add(tailTrim);

  root.add(wingL, wingR, tail);
  return { root, wingL, wingR, tail };
}

/** A6 — Semi-transparent glowing cyan Ghost Racer for Personal-Best Time Trials */
export function createGhostRacerMesh(isKart: boolean): THREE.Group {
  const g = new THREE.Group();
  const ghostMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const rimMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.65,
    wireframe: true,
  });

  if (isKart) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.28, 2.0), ghostMat);
    deck.position.y = 0.42;
    const wire = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.3, 2.04), rimMat);
    wire.position.y = 0.42;
    const driver = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.55, 6, 8), ghostMat);
    driver.position.set(0, 1.0, -0.1);
    g.add(deck, wire, driver);
  } else {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.85, 6, 10), ghostMat);
    body.position.y = 0.95;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), ghostMat);
    head.position.y = 1.65;
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.65, 16), rimMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.08;
    g.add(body, head, halo);
  }
  return g;
}


/** A4 — Sleek Road Bicycle for Free Roam & Cycling */
export function createRoadBikeMesh(accentHex = 0xec4899): THREE.Group {
  const bike = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.35, metalness: 0.45 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const wheelGeo = new THREE.TorusGeometry(0.42, 0.06, 8, 18);
  const wFront = new THREE.Mesh(wheelGeo, tireMat);
  wFront.rotation.y = Math.PI / 2;
  wFront.position.set(0, 0.44, 0.68);
  const wBack = new THREE.Mesh(wheelGeo, tireMat);
  wBack.rotation.y = Math.PI / 2;
  wBack.position.set(0, 0.44, -0.68);
  const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.32, 8), frameMat);
  topTube.rotation.x = Math.PI / 2;
  topTube.position.set(0, 0.84, 0);
  const seatPost = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.56, 8), frameMat);
  seatPost.position.set(0, 0.68, -0.28);
  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.76, 8), frameMat);
  fork.position.set(0, 0.76, 0.57);
  fork.rotation.x = -0.3;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.58, 8), tireMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.11, 0.45);
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.06, 0.3), tireMat);
  saddle.position.set(0, 0.95, -0.28);
  const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.78, 8), frameMat);
  downTube.position.set(0, 0.62, 0.25);
  downTube.rotation.x = 0.95;

  const spokeMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.3, metalness: 0.7 });
  const spokeGeo = new THREE.BoxGeometry(0.8, 0.018, 0.018);
  for (const wheel of [wFront, wBack]) {
    for (let i = 0; i < 4; i++) {
      const spoke = new THREE.Mesh(spokeGeo, spokeMat);
      spoke.rotation.z = (i * Math.PI) / 4;
      wheel.add(spoke);
    }
  }

  const crank = new THREE.Group();
  crank.position.set(0, 0.4, -0.05);
  crank.add(new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 6, 14).rotateY(Math.PI / 2), spokeMat));
  const pedals: THREE.Mesh[] = [];
  const armGeo = new THREE.BoxGeometry(0.025, 0.16, 0.03);
  const pedalGeo = new THREE.BoxGeometry(0.11, 0.03, 0.09);
  for (const side of [-1, 1]) {
    const up = side < 0 ? 1 : -1;
    const arm = new THREE.Mesh(armGeo, spokeMat);
    arm.position.set(side * 0.06, up * 0.08, 0);
    const pedal = new THREE.Mesh(pedalGeo, tireMat);
    pedal.position.set(side * 0.13, up * 0.16, 0);
    crank.add(arm, pedal);
    pedals.push(pedal);
  }

  bike.add(wFront, wBack, topTube, seatPost, fork, bar, saddle, downTube, crank);
  bike.userData = { wFront, wBack, crank, pedals, kind: 'bike' };
  return bike;
}


/** E1 — Honest Karma: Colorful Tricolor Flowerbed + festive post */
export function createKarmaFlowerbedMesh(): THREE.Group {
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.35, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 }),
  );
  box.position.y = 0.18;
  const bush = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 0.25, 0.72),
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.9 }),
  );
  bush.position.y = 0.42;
  g.add(box, bush);
  const colors = [0xfacc15, 0xec4899, 0xef4444, 0x38bdf8, 0xf59e0b];
  for (let i = 0; i < 6; i++) {
    const fl = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 8, 6),
      new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.5 }),
    );
    fl.position.set(-0.75 + i * 0.3, 0.6, (i % 2 === 0 ? 0.15 : -0.15));
    g.add(fl);
  }
  return g;
}

/** E1 — Corrupt Karma: Street Pothole + Warning Cone */
export function createKarmaPotholeMesh(): THREE.Group {
  const g = new THREE.Group();
  const hole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.95, 0.04, 14),
    new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.95 }),
  );
  hole.position.y = 0.025;
  const puddle = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 12),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.2, metalness: 0.4 }),
  );
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.y = 0.05;
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.2, 0.58, 8),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 }),
  );
  cone.position.set(0.85, 0.29, 0.35);
  g.add(hole, puddle, cone);
  return g;
}

/** E2 — Interactive Ecuadorian Easter Egg Secret Prop */
export function createEasterEggPropMesh(variant: number): THREE.Group {
  const g = new THREE.Group();
  const v = variant % 3;
  if (v === 0) {
    // Classic stray street soccer ball with golden sparkle ring
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 }),
    );
    ball.position.y = 0.32;
    const stripe = new THREE.Mesh(
      new THREE.TorusGeometry(0.31, 0.04, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }),
    );
    stripe.position.y = 0.32;
    g.add(ball, stripe);
  } else if (v === 1) {
    // Antique golden Quito street lantern
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.3, 0.9, 10),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.4 }),
    );
    base.position.y = 0.45;
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 12, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.85,
        roughness: 0.2,
      }),
    );
    orb.position.y = 1.1;
    g.add(base, orb);
  } else {
    // Golden Ecuadorian mini-monument bell
    const ped = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.5, 0.75),
      new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.85 }),
    );
    ped.position.y = 0.25;
    const bell = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.58, 12),
      new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.28, metalness: 0.78 }),
    );
    bell.position.y = 0.78;
    g.add(ped, bell);
  }
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.72, 18),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);
  return g;
}
