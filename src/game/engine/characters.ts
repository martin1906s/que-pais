import * as THREE from 'three';
import type { CharacterLook, ShopUpgradeId } from '../types';
import { attachChullaGlbAsync } from './glbCharacter';
import { createFabricBumpTexture, createSkinBumpTexture } from './textures';

let _fabricBump: THREE.CanvasTexture | null = null;
let _skinBump: THREE.CanvasTexture | null = null;
function getFabricBump(): THREE.CanvasTexture {
  if (!_fabricBump) _fabricBump = createFabricBumpTexture();
  return _fabricBump;
}
function getSkinBump(): THREE.CanvasTexture {
  if (!_skinBump) _skinBump = createSkinBumpTexture();
  return _skinBump;
}

export function getSharedCharacterBumpMaps(): {
  fabric: THREE.CanvasTexture;
  skin: THREE.CanvasTexture;
} {
  return { fabric: getFabricBump(), skin: getSkinBump() };
}

// Sculpted anatomical torso using LatheGeometry (natural chest, tapered waist, flared jacket hem)
const SCULPTED_TORSO = new THREE.LatheGeometry(
  [
    new THREE.Vector2(0.01, -0.30),
    new THREE.Vector2(0.245, -0.28),
    new THREE.Vector2(0.215, -0.06),
    new THREE.Vector2(0.288, 0.14),
    new THREE.Vector2(0.305, 0.24),
    new THREE.Vector2(0.18, 0.29),
    new THREE.Vector2(0.01, 0.30),
  ],
  12,
);

// Sculpted anatomical head profile (cranium, cheekbones, tapered chin)
const SCULPTED_HEAD = new THREE.LatheGeometry(
  [
    new THREE.Vector2(0.01, -0.21),
    new THREE.Vector2(0.11, -0.17),
    new THREE.Vector2(0.182, -0.07),
    new THREE.Vector2(0.218, 0.04),
    new THREE.Vector2(0.222, 0.13),
    new THREE.Vector2(0.182, 0.21),
    new THREE.Vector2(0.095, 0.25),
    new THREE.Vector2(0.01, 0.26),
  ],
  14,
);

export interface AnimatedCharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  shadowMesh: THREE.Mesh;
  hitFlashTimer: number;
  baseMaterials: THREE.MeshStandardMaterial[];
  scaleX: number;
  scaleY: number;
  scaleZ: number;
}

// Shared high-resolution sculpted geometries across ALL characters (smooth shading, zero cartoon outlines)
const GEO = {
  // Anatomical legs & leather shoes
  thigh: new THREE.CylinderGeometry(0.112, 0.092, 0.37, 14),
  knee: new THREE.SphereGeometry(0.088, 10, 8),
  shin: new THREE.CylinderGeometry(0.088, 0.068, 0.35, 14),
  boot: new THREE.BoxGeometry(0.158, 0.11, 0.265),
  bootToe: new THREE.SphereGeometry(0.078, 10, 8),
  // Pelvis & torso variants
  pelvis: new THREE.CylinderGeometry(0.238, 0.222, 0.17, 16),
  belt: new THREE.CylinderGeometry(0.248, 0.248, 0.064, 16),
  buckle: new THREE.BoxGeometry(0.09, 0.068, 0.042),
  torso: SCULPTED_TORSO,
  collar: new THREE.CylinderGeometry(0.155, 0.195, 0.09, 14),
  poncho: new THREE.ConeGeometry(0.45, 0.72, 18, 1, false),
  pollera: new THREE.CylinderGeometry(0.22, 0.43, 0.54, 18),
  polleraTrim: new THREE.TorusGeometry(0.425, 0.022, 8, 20),
  shirtV: new THREE.BoxGeometry(0.16, 0.28, 0.05),
  tie: new THREE.BoxGeometry(0.046, 0.26, 0.052),
  lapel: new THREE.BoxGeometry(0.08, 0.28, 0.05),
  scarf: new THREE.TorusGeometry(0.155, 0.042, 10, 18),
  scarfTail: new THREE.BoxGeometry(0.095, 0.24, 0.032),
  shoulder: new THREE.SphereGeometry(0.102, 12, 10),
  // Arms & hands
  upperArm: new THREE.CylinderGeometry(0.082, 0.072, 0.28, 12),
  elbow: new THREE.SphereGeometry(0.068, 8, 8),
  foreArm: new THREE.CylinderGeometry(0.068, 0.056, 0.25, 12),
  cuff: new THREE.CylinderGeometry(0.062, 0.06, 0.042, 10),
  hand: new THREE.SphereGeometry(0.062, 10, 8),
  // Realistic Sculpted Head & Face
  neck: new THREE.CylinderGeometry(0.082, 0.096, 0.12, 12),
  head: SCULPTED_HEAD,
  jaw: new THREE.SphereGeometry(0.172, 14, 10),
  nose: new THREE.ConeGeometry(0.032, 0.078, 8),
  ear: new THREE.SphereGeometry(0.042, 8, 8),
  eyeWhite: new THREE.SphereGeometry(0.031, 10, 8),
  iris: new THREE.SphereGeometry(0.021, 8, 8),
  pupil: new THREE.SphereGeometry(0.013, 8, 6),
  brow: new THREE.BoxGeometry(0.072, 0.017, 0.02),
  mouth: new THREE.BoxGeometry(0.078, 0.016, 0.018),
  hairCap: new THREE.SphereGeometry(0.236, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
  braid: new THREE.CylinderGeometry(0.04, 0.024, 0.36, 8),
  longHair: new THREE.CylinderGeometry(0.215, 0.255, 0.34, 14, 1, false, Math.PI * 0.35, Math.PI * 1.3),
  curlyHair: new THREE.DodecahedronGeometry(0.245, 2),
  // Sash & Shadow
  sashStripe: new THREE.BoxGeometry(0.072, 0.68, 0.032),
  shadow: new THREE.PlaneGeometry(1.25, 1.25),
};

// Fast mobile-optimized PBR materials (MeshStandardMaterial with envMapIntensity = 3x faster than MeshPhysicalMaterial on Android GPUs!)
const SHARED_BOOT_MAT = new THREE.MeshStandardMaterial({
  color: 0x1a1410,
  roughness: 0.24,
  metalness: 0.28,
  envMapIntensity: 1.15,
});
const SHARED_EYE_WHITE = new THREE.MeshStandardMaterial({
  color: 0xf8fafc,
  roughness: 0.06,
  metalness: 0.05,
  envMapIntensity: 1.5,
});
const SHARED_IRIS = new THREE.MeshStandardMaterial({
  color: 0x422b1d,
  roughness: 0.08,
  metalness: 0.12,
  envMapIntensity: 1.6,
});
const SHARED_PUPIL = new THREE.MeshStandardMaterial({
  color: 0x05070a,
  roughness: 0.04,
  metalness: 0.15,
  envMapIntensity: 1.8,
});
const SHARED_MOUTH = new THREE.MeshStandardMaterial({ color: 0x8f493d, roughness: 0.42 });
const SHARED_GOLD_MAT = new THREE.MeshStandardMaterial({
  color: 0xefc23a,
  roughness: 0.18,
  metalness: 0.92,
  envMapIntensity: 1.35,
});
const SHARED_DARK_METAL = new THREE.MeshStandardMaterial({
  color: 0x243044,
  roughness: 0.3,
  metalness: 0.68,
});

export function buildAnimatedCharacter(
  look: CharacterLook,
  role: 'hero' | 'leader' | 'informant' | 'enemy' | 'ally',
  shadowTex: THREE.CanvasTexture,
  scale = 1.0,
  skinId?: string,
): AnimatedCharacterRig {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  // Soft Ground Contact Shadow
  const shadowMesh = new THREE.Mesh(
    GEO.shadow,
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.018;
  root.add(shadowMesh);

  // Fast, realistic PBR material response with shared procedural micro-bump maps
  const fabricBump = getFabricBump();
  const skinBump = getSkinBump();
  const skinMat = new THREE.MeshStandardMaterial({
    color: look.skinColor,
    roughness: 0.5,
    metalness: 0.02,
    bumpMap: skinBump,
    bumpScale: 0.004,
    envMapIntensity: 0.85,
  });
  const coatMat = new THREE.MeshStandardMaterial({
    color: look.coatColor,
    roughness: 0.72,
    metalness: 0.06,
    bumpMap: fabricBump,
    bumpScale: 0.012,
    envMapIntensity: 0.95,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: look.pantsColor,
    roughness: 0.82,
    metalness: 0.02,
    bumpMap: fabricBump,
    bumpScale: 0.01,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: look.shirtColor ?? 0xf7f3e8,
    roughness: 0.62,
    metalness: 0.02,
    bumpMap: fabricBump,
    bumpScale: 0.006,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: look.accentColor,
    roughness: 0.36,
    metalness: 0.34,
  });
  const hatMat = new THREE.MeshStandardMaterial({
    color: look.hatColor,
    roughness: 0.68,
    metalness: 0.06,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: look.hairColor ?? look.mustacheColor ?? 0x1d1612,
    roughness: 0.72,
    metalness: 0.06,
  });

  const baseMaterials = [skinMat, coatMat, pantsMat, shirtMat, accentMat, hatMat];

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const outfit = look.outfitStyle ?? 'jacket';

  // --- Articulated Realistic Legs ---
  const buildLeg = (xOffset: number): THREE.Group => {
    const hip = new THREE.Group();
    hip.position.set(xOffset, 0.76, 0);

    const thigh = new THREE.Mesh(GEO.thigh, pantsMat);
    thigh.position.y = -0.18;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Mesh(GEO.knee, pantsMat);
    knee.position.y = -0.35;
    hip.add(knee);

    const shin = new THREE.Mesh(GEO.shin, outfit === 'pollera' ? skinMat : pantsMat);
    shin.position.y = -0.5;
    shin.castShadow = true;
    hip.add(shin);

    const boot = new THREE.Mesh(GEO.boot, SHARED_BOOT_MAT);
    boot.position.set(0, -0.7, 0.042);
    boot.castShadow = true;
    hip.add(boot);

    const toe = new THREE.Mesh(GEO.bootToe, SHARED_BOOT_MAT);
    toe.position.set(0, -0.71, 0.158);
    toe.scale.set(0.95, 0.65, 1.0);
    hip.add(toe);

    return hip;
  };

  const leftLeg = buildLeg(-0.132);
  const rightLeg = buildLeg(0.132);
  bodyPivot.add(leftLeg, rightLeg);

  // --- Pelvis / Pollera Skirt ---
  if (outfit === 'pollera') {
    const skirt = new THREE.Mesh(GEO.pollera, pantsMat);
    skirt.position.y = 0.68;
    skirt.castShadow = true;
    bodyPivot.add(skirt);

    const trim = new THREE.Mesh(GEO.polleraTrim, accentMat);
    trim.position.y = 0.44;
    trim.rotation.x = Math.PI / 2;
    bodyPivot.add(trim);
  } else {
    const pelvis = new THREE.Mesh(GEO.pelvis, pantsMat);
    pelvis.position.y = 0.81;
    pelvis.scale.set(1.05, 1, 0.8);
    pelvis.castShadow = true;
    bodyPivot.add(pelvis);

    const belt = new THREE.Mesh(GEO.belt, SHARED_BOOT_MAT);
    belt.position.y = 0.89;
    belt.scale.set(1.05, 1, 0.82);
    bodyPivot.add(belt);

    const buckle = new THREE.Mesh(GEO.buckle, SHARED_GOLD_MAT);
    buckle.position.set(0, 0.89, 0.21);
    bodyPivot.add(buckle);
  }

  // --- Torso / Poncho / Guayabera / Tunic ---
  const torso = new THREE.Mesh(GEO.torso, outfit === 'pollera' ? shirtMat : coatMat);
  torso.position.y = 1.18;
  torso.scale.set(1.1, 1, 0.76);
  torso.castShadow = true;
  bodyPivot.add(torso);

  const collar = new THREE.Mesh(GEO.collar, outfit === 'pollera' ? shirtMat : coatMat);
  collar.position.set(0, 1.46, 0);
  collar.scale.set(1.02, 1, 0.88);
  bodyPivot.add(collar);

  if (outfit === 'poncho') {
    const ponchoMesh = new THREE.Mesh(GEO.poncho, coatMat);
    ponchoMesh.position.y = 1.16;
    ponchoMesh.scale.set(1.06, 1, 0.86);
    ponchoMesh.castShadow = true;
    bodyPivot.add(ponchoMesh);

    const trimRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.41, 0.025, 8, 18),
      accentMat,
    );
    trimRing.position.y = 0.86;
    trimRing.rotation.x = Math.PI / 2;
    trimRing.scale.set(1.04, 0.85, 1);
    bodyPivot.add(trimRing);
  } else if (outfit === 'guayabera' || outfit === 'tunic') {
    const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.46, 0.036), accentMat);
    stripL.position.set(-0.115, 1.17, 0.205);
    const stripR = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.46, 0.036), accentMat);
    stripR.position.set(0.115, 1.17, 0.205);
    bodyPivot.add(stripL, stripR);
  } else if (outfit === 'jacket') {
    const shirtV = new THREE.Mesh(GEO.shirtV, shirtMat);
    shirtV.position.set(0, 1.31, 0.2);
    bodyPivot.add(shirtV);

    const tie = new THREE.Mesh(GEO.tie, accentMat);
    tie.position.set(0, 1.24, 0.222);
    bodyPivot.add(tie);

    const lapelL = new THREE.Mesh(GEO.lapel, coatMat);
    lapelL.position.set(-0.105, 1.31, 0.206);
    lapelL.rotation.z = -0.22;
    const lapelR = new THREE.Mesh(GEO.lapel, coatMat);
    lapelR.position.set(0.105, 1.31, 0.206);
    lapelR.rotation.z = 0.22;
    bodyPivot.add(lapelL, lapelR);
  }

  // Optional Scarf
  if (look.hasScarf) {
    const scarfMat = new THREE.MeshStandardMaterial({
      color: look.scarfColor ?? look.accentColor,
      roughness: 0.68,
    });
    const scarf = new THREE.Mesh(GEO.scarf, scarfMat);
    scarf.position.set(0, 1.44, 0.02);
    scarf.rotation.x = Math.PI / 2;
    bodyPivot.add(scarf);

    const tail = new THREE.Mesh(GEO.scarfTail, scarfMat);
    tail.position.set(0.11, 1.32, 0.185);
    tail.rotation.z = -0.14;
    bodyPivot.add(tail);
  }

  // Optional Presidential Tricolor Sash
  if (look.hasSash) {
    const sashGroup = new THREE.Group();
    sashGroup.position.set(0, 1.18, 0.236);
    sashGroup.rotation.z = 0.56;
    const sashColors = [0xf4c430, 0x1d4ed8, 0xd62828];
    sashColors.forEach((hex, idx) => {
      const strip = new THREE.Mesh(
        GEO.sashStripe,
        new THREE.MeshStandardMaterial({ color: hex, roughness: 0.35, metalness: 0.15 }),
      );
      strip.position.x = (idx - 1) * 0.046;
      sashGroup.add(strip);
    });
    bodyPivot.add(sashGroup);
  }

  // --- Articulated Arms + Cuffs + Props ---
  const buildArm = (xOffset: number, withProp: boolean): THREE.Group => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(xOffset, 1.38, 0);

    const sleeveMat = outfit === 'pollera' ? shirtMat : coatMat;
    const shoulder = new THREE.Mesh(GEO.shoulder, sleeveMat);
    shoulderPivot.add(shoulder);

    const upper = new THREE.Mesh(GEO.upperArm, sleeveMat);
    upper.position.y = -0.15;
    upper.castShadow = true;
    shoulderPivot.add(upper);

    const elbow = new THREE.Mesh(GEO.elbow, sleeveMat);
    elbow.position.y = -0.28;
    shoulderPivot.add(elbow);

    const fore = new THREE.Mesh(GEO.foreArm, outfit === 'tunic' ? skinMat : sleeveMat);
    fore.position.set(0, -0.37, 0.03);
    fore.rotation.x = -0.16;
    fore.castShadow = true;
    shoulderPivot.add(fore);

    if (outfit === 'jacket') {
      const cuff = new THREE.Mesh(GEO.cuff, shirtMat);
      cuff.position.set(0, -0.47, 0.055);
      shoulderPivot.add(cuff);
    }

    const hand = new THREE.Mesh(GEO.hand, skinMat);
    hand.position.set(0, -0.51, 0.068);
    shoulderPivot.add(hand);

    if (withProp && look.propType && look.propType !== 'none') {
      if (look.propType === 'briefcase') {
        const bag = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, 0.38), SHARED_BOOT_MAT);
        bag.position.set(0, -0.63, 0.08);
        const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.08), SHARED_GOLD_MAT);
        clasp.position.set(0, -0.52, 0.08);
        shoulderPivot.add(bag, clasp);
      } else if (look.propType === 'megaphone') {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.32, 12), accentMat);
        cone.rotation.x = -Math.PI / 2;
        cone.position.set(0, -0.47, 0.25);
        shoulderPivot.add(cone);
      } else if (look.propType === 'scroll') {
        const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.34, 10), shirtMat);
        scroll.rotation.x = Math.PI / 2;
        scroll.position.set(0, -0.49, 0.16);
        shoulderPivot.add(scroll);
      } else if (look.propType === 'camera') {
        const cam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.16), SHARED_DARK_METAL);
        cam.position.set(0, -0.46, 0.2);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.12, 12), SHARED_GOLD_MAT);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(0, -0.46, 0.3);
        shoulderPivot.add(cam, lens);
      } else if (look.propType === 'guitar') {
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.36, 0.07),
          new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.3, metalness: 0.15 }),
        );
        body.position.set(-0.08, -0.42, 0.2);
        body.rotation.z = -0.35;
        const neckG = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.42, 0.045), SHARED_BOOT_MAT);
        neckG.position.set(0.05, -0.18, 0.2);
        neckG.rotation.z = -0.35;
        shoulderPivot.add(body, neckG);
      } else if (look.propType === 'lantern') {
        const glow = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.11, 1),
          new THREE.MeshStandardMaterial({
            color: 0xfef08a,
            emissive: 0xfacc15,
            emissiveIntensity: 1.0,
          }),
        );
        glow.position.set(0, -0.58, 0.14);
        shoulderPivot.add(glow);
      } else if (look.propType === 'flag_sign') {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.95, 8), SHARED_BOOT_MAT);
        pole.position.set(0, -0.15, 0.16);
        const sign = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 0.32, 0.036),
          new THREE.MeshStandardMaterial({ color: 0xf8f4e8, roughness: 0.65 }),
        );
        sign.position.set(0, 0.35, 0.16);
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.52, 0.085, 0.044),
          new THREE.MeshStandardMaterial({ color: 0xf4c430, roughness: 0.5 }),
        );
        stripe.position.set(0, 0.44, 0.16);
        shoulderPivot.add(pole, sign, stripe);
      } else if (look.propType === 'shield') {
        const shield = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.68, 0.06),
          new THREE.MeshStandardMaterial({
            color: 0x334155,
            roughness: 0.24,
            metalness: 0.55,
          }),
        );
        shield.position.set(0.06, -0.44, 0.24);
        shoulderPivot.add(shield);
      } else if (look.propType === 'barrel') {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.28, 12), SHARED_DARK_METAL);
        bar.position.set(0, -0.58, 0.12);
        shoulderPivot.add(bar);
      }
    }

    return shoulderPivot;
  };

  const leftArm = buildArm(-0.36, false);
  const rightArm = buildArm(0.36, true);
  bodyPivot.add(leftArm, rightArm);

  // --- Sculpted Realistic Head & Face (zero cartoon ink outlines) ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.52, 0);
  bodyPivot.add(headGroup);

  const neck = new THREE.Mesh(GEO.neck, skinMat);
  neck.position.y = -0.02;
  headGroup.add(neck);

  const head = new THREE.Mesh(GEO.head, skinMat);
  head.position.y = 0.2;
  head.scale.set(0.92, 1.06, 0.94);
  head.castShadow = true;
  headGroup.add(head);

  const jaw = new THREE.Mesh(GEO.jaw, skinMat);
  jaw.position.set(0, 0.085, 0.028);
  jaw.scale.set(0.86, 0.72, 0.85);
  headGroup.add(jaw);

  const nose = new THREE.Mesh(GEO.nose, skinMat);
  nose.position.set(0, 0.19, 0.212);
  nose.rotation.x = Math.PI * 0.46;
  headGroup.add(nose);

  const earL = new THREE.Mesh(GEO.ear, skinMat);
  earL.position.set(-0.205, 0.2, -0.01);
  const earR = new THREE.Mesh(GEO.ear, skinMat);
  earR.position.set(0.205, 0.2, -0.01);
  headGroup.add(earL, earR);

  // Natural layered eyes (sclera + iris + pupil + brow)
  const browTilt = role === 'enemy' ? 0.22 : -0.04;
  [-0.074, 0.074].forEach((ex, i) => {
    const sclera = new THREE.Mesh(GEO.eyeWhite, SHARED_EYE_WHITE);
    sclera.position.set(ex, 0.228, 0.19);
    const iris = new THREE.Mesh(GEO.iris, SHARED_IRIS);
    iris.position.set(ex, 0.228, 0.208);
    const pupil = new THREE.Mesh(GEO.pupil, SHARED_PUPIL);
    pupil.position.set(ex, 0.228, 0.216);
    const brow = new THREE.Mesh(GEO.brow, hairMat);
    brow.position.set(ex, 0.278, 0.196);
    brow.rotation.z = i === 0 ? -browTilt : browTilt;
    headGroup.add(sclera, iris, pupil, brow);
  });

  const mouth = new THREE.Mesh(GEO.mouth, SHARED_MOUTH);
  mouth.position.set(0, 0.118, 0.196);
  headGroup.add(mouth);

  // Hair Styles
  const hairStyle = look.hairStyle ?? 'short';
  if (look.hatStyle !== 'hood') {
    if (hairStyle === 'curly') {
      const curly = new THREE.Mesh(GEO.curlyHair, hairMat);
      curly.position.set(0, 0.27, -0.03);
      curly.scale.set(1.0, 0.9, 1.0);
      headGroup.add(curly);
    } else {
      const cap = new THREE.Mesh(GEO.hairCap, hairMat);
      cap.position.set(0, 0.23, -0.015);
      cap.scale.set(0.96, 1.02, 0.98);
      headGroup.add(cap);
    }
    if (hairStyle === 'braids') {
      const bL = new THREE.Mesh(GEO.braid, hairMat);
      bL.position.set(-0.175, 0.05, -0.1);
      bL.rotation.z = 0.14;
      const bR = new THREE.Mesh(GEO.braid, hairMat);
      bR.position.set(0.175, 0.05, -0.1);
      bR.rotation.z = -0.14;
      headGroup.add(bL, bR);
    } else if (hairStyle === 'long') {
      const longH = new THREE.Mesh(GEO.longHair, hairMat);
      longH.position.set(0, 0.12, -0.04);
      headGroup.add(longH);
    }
  }

  // Mustache
  if (look.hasMustache) {
    const mMat = new THREE.MeshStandardMaterial({
      color: look.mustacheColor ?? 0x261d17,
      roughness: 0.78,
    });
    const mL = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.034, 0.04), mMat);
    mL.position.set(-0.046, 0.146, 0.21);
    mL.rotation.z = 0.12;
    const mR = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.034, 0.04), mMat);
    mR.position.set(0.046, 0.146, 0.21);
    mR.rotation.z = -0.12;
    headGroup.add(mL, mR);
  }

  // Glasses (refined rimmed frames)
  if (look.hasGlasses) {
    const gMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.2, metalness: 0.78 });
    const gL = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.008, 6, 12), gMat);
    gL.position.set(-0.074, 0.228, 0.224);
    const gR = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.008, 6, 12), gMat);
    gR.position.set(0.074, 0.228, 0.224);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.01, 0.01), gMat);
    bridge.position.set(0, 0.23, 0.224);
    headGroup.add(gL, gR, bridge);
  }

  // --- Distinct Ecuadorian & Historical Hats ---
  if (look.hatStyle === 'panama') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.028, 18), hatMat);
    brim.position.y = 0.365;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.235, 0.17, 16), hatMat);
    crown.position.y = 0.455;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.042, 16), accentMat);
    band.position.y = 0.395;
    headGroup.add(brim, crown, band);
  } else if (look.hatStyle === 'andino') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.34, 0.036, 16), hatMat);
    brim.position.y = 0.365;
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.225, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hatMat);
    crown.position.y = 0.375;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.038, 16), accentMat);
    band.position.y = 0.395;
    headGroup.add(brim, crown, band);
  } else if (look.hatStyle === 'cap') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.235, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hatMat);
    dome.position.y = 0.305;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.028, 0.23), hatMat);
    visor.position.set(0, 0.325, 0.195);
    headGroup.add(dome, visor);
  } else if (look.hatStyle === 'feather_band') {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.232, 0.232, 0.062, 16), hatMat);
    band.position.y = 0.335;
    headGroup.add(band);
    [-0.1, 0, 0.1].forEach((fx, idx) => {
      const feather = new THREE.Mesh(
        new THREE.ConeGeometry(0.036, 0.24, 6),
        new THREE.MeshStandardMaterial({
          color: idx === 1 ? 0xfacc15 : 0xdc2626,
          roughness: 0.5,
        }),
      );
      feather.position.set(fx, 0.455, -0.05);
      feather.rotation.z = -fx * 1.4;
      headGroup.add(feather);
    });
  } else if (look.hatStyle === 'hood') {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.255, 14, 12), hatMat);
    hood.position.set(0, 0.215, -0.01);
    headGroup.add(hood);
  } else if (look.hatStyle === 'bicorne') {
    const hat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.23, 0.21), hatMat);
    hat.position.y = 0.445;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.048, 0.23), SHARED_GOLD_MAT);
    trim.position.y = 0.355;
    headGroup.add(hat, trim);
  } else if (look.hatStyle === 'sombrero_alfaro') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.032, 18), hatMat);
    brim.position.y = 0.365;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.245, 0.21, 16), hatMat);
    crown.position.y = 0.485;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.048, 16), accentMat);
    band.position.y = 0.405;
    headGroup.add(brim, crown, band);
  } else if (look.hatStyle === 'military_cap' || look.hatStyle === 'police_cap') {
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.225, 0.135, 16), hatMat);
    crown.position.y = 0.415;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.03, 0.21), SHARED_BOOT_MAT);
    visor.position.set(0, 0.355, 0.185);
    const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), SHARED_GOLD_MAT);
    badge.position.set(0, 0.425, 0.245);
    headGroup.add(crown, visor, badge);
  } else if (look.hatStyle === 'beanie') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.242, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hatMat);
    dome.position.y = 0.285;
    headGroup.add(dome);
  }

  const rig: AnimatedCharacterRig = {
    root,
    bodyPivot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shadowMesh,
    hitFlashTimer: 0,
    baseMaterials,
    scaleX: 1,
    scaleY: 1,
    scaleZ: 1,
  };
  attachChullaGlbAsync(rig, look, skinId, fabricBump, skinBump, role);
  return rig;
}

export function triggerCharacterHitFlash(rig: AnimatedCharacterRig, duration = 0.1): void {
  rig.hitFlashTimer = duration;
  rig.scaleX = 1.16;
  rig.scaleY = 0.87;
  rig.scaleZ = 1.16;
}

export function animateCharacterRig(
  rig: AnimatedCharacterRig,
  dt: number,
  elapsed: number,
  speed: number,
  walkPhase: number,
  options?: {
    inAir?: boolean;
    dashing?: boolean;
    talking?: boolean;
    charging?: boolean;
    stunned?: boolean;
    cheering?: boolean;
    dancing?: boolean;
    celebratingGoal?: boolean;
    baseScale?: number;
  },
): void {
  const baseScale = options?.baseScale ?? 1.0;

  if (rig.hitFlashTimer > 0) {
    rig.hitFlashTimer = Math.max(0, rig.hitFlashTimer - dt);
    const flashOn = rig.hitFlashTimer > 0;
    for (const m of rig.baseMaterials) {
      m.emissive.setHex(flashOn ? 0xffffff : 0x000000);
      m.emissiveIntensity = flashOn ? 0.65 : 0;
    }
  }

  const recover = 1 - Math.exp(-14 * dt);
  rig.scaleX += (1 - rig.scaleX) * recover;
  rig.scaleY += (1 - rig.scaleY) * recover;
  rig.scaleZ += (1 - rig.scaleZ) * recover;
  rig.root.scale.set(baseScale * rig.scaleX, baseScale * rig.scaleY, baseScale * rig.scaleZ);

  const moving = speed > 0.35;
  const amp = Math.min(1, speed / 7.5);
  // Per-character offset so a crowd never moves in lockstep
  const seed = (rig.root.id * 2.399) % (Math.PI * 2);
  const P = _pose;
  P.bodyY = 0; P.bodyRX = 0; P.bodyRY = 0; P.bodyRZ = 0;
  P.headRX = 0; P.headRY = 0; P.headRZ = 0;
  // Relaxed default: arms hang a little away from the hips, feet slightly apart
  P.lArmX = 0; P.lArmZ = -0.03; P.rArmX = 0; P.rArmZ = 0.03;
  P.lLegX = 0; P.lLegZ = -0.03; P.rLegX = 0; P.rLegZ = 0.03;
  P.lKnee = 0; P.rKnee = 0;
  let rate = 16;

  if (options?.stunned) {
    P.bodyY = Math.abs(Math.sin(elapsed * 16)) * 0.08;
    P.bodyRZ = Math.sin(elapsed * 22) * 0.16;
    P.headRY = Math.sin(elapsed * 18) * 0.38;
    P.lArmX = -2.0; P.rArmX = -2.0;
    P.lArmZ = -0.25; P.rArmZ = 0.25;
    P.lLegX = 0.14; P.rLegX = -0.14;
    P.lKnee = 0.25; P.rKnee = 0.25;
    rate = 24;
  } else if (options?.dancing) {
    // Hip sway, alternating arm waves, head bob, bounce on bent knees
    const beat = elapsed * 8.5 + seed;
    const bounce = Math.abs(Math.sin(beat));
    P.bodyY = bounce * 0.11 - 0.04;
    P.bodyRX = Math.sin(beat * 0.5) * 0.08;
    P.bodyRY = Math.sin(beat * 0.5) * 0.35;
    P.bodyRZ = Math.sin(beat) * 0.14;
    P.lArmX = -1.7 + Math.sin(beat) * 0.95;
    P.lArmZ = 0.45 + Math.cos(beat) * 0.45;
    P.rArmX = -1.7 - Math.sin(beat) * 0.95;
    P.rArmZ = -0.45 - Math.cos(beat) * 0.45;
    P.lLegX = Math.sin(beat) * 0.28; P.rLegX = -Math.sin(beat) * 0.28;
    P.lKnee = (1 - bounce) * 0.45; P.rKnee = (1 - bounce) * 0.45;
    P.headRX = Math.sin(beat * 2) * 0.09; P.headRY = Math.sin(beat) * 0.22; P.headRZ = Math.cos(beat) * 0.12;
    rate = 22;
  } else if (options?.celebratingGoal) {
    // Open-arms "airplane" sprint celebration
    const run = Math.sin(elapsed * 14);
    P.bodyY = Math.abs(Math.sin(elapsed * 12)) * 0.18;
    P.bodyRX = 0.18; P.bodyRZ = Math.sin(elapsed * 7) * 0.18;
    P.lArmX = -0.35; P.lArmZ = 1.42; P.rArmX = -0.35; P.rArmZ = -1.42;
    P.lLegX = run * 0.78; P.rLegX = -run * 0.78;
    P.lKnee = Math.max(0, -Math.cos(elapsed * 14)) * 0.9;
    P.rKnee = Math.max(0, Math.cos(elapsed * 14)) * 0.9;
    P.headRX = -0.22; P.headRY = Math.sin(elapsed * 5) * 0.25;
    rate = 22;
  } else if (options?.cheering) {
    const hop = Math.abs(Math.sin(elapsed * 8 + seed));
    P.bodyY = hop * 0.1;
    P.bodyRZ = Math.sin(elapsed * 6 + seed) * 0.05;
    P.lArmX = -2.25 + Math.sin(elapsed * 11 + seed) * 0.22; P.lArmZ = -0.2;
    P.rArmX = -2.35 + Math.cos(elapsed * 11 + seed) * 0.22; P.rArmZ = 0.2;
    P.lLegX = Math.sin(walkPhase) * 0.45 * amp; P.rLegX = -Math.sin(walkPhase) * 0.45 * amp;
    P.lKnee = (1 - hop) * 0.35; P.rKnee = (1 - hop) * 0.35;
    P.headRX = -0.1; P.headRY = Math.sin(elapsed * 4 + seed) * 0.14;
    rate = 20;
  } else if (options?.inAir) {
    P.bodyRX = 0.12;
    P.lArmX = -1.05; P.rArmX = -1.05; P.lArmZ = -0.35; P.rArmZ = 0.35;
    P.lLegX = 0.4; P.rLegX = -0.34;
    P.lKnee = 0.55; P.rKnee = 0.35;
    rate = 18;
  } else if (options?.dashing) {
    P.bodyY = -0.05; P.bodyRX = 0.32;
    P.lArmX = 1.0; P.rArmX = 1.0; P.lArmZ = -0.2; P.rArmZ = 0.2;
    P.lLegX = -0.48; P.rLegX = 0.48;
    P.lKnee = 0.3; P.rKnee = 0.55;
    rate = 24;
  } else if (options?.charging) {
    P.bodyY = -0.06;
    P.bodyRX = 0.22; P.bodyRZ = Math.sin(elapsed * 30) * 0.07;
    P.lArmX = -0.85; P.rArmX = -0.85; P.lArmZ = -0.15; P.rArmZ = 0.15;
    P.lLegX = -0.12; P.rLegX = 0.1;
    P.lKnee = 0.35; P.rKnee = 0.35;
    rate = 20;
  } else if (moving) {
    const stride = Math.sin(walkPhase);
    const swing = Math.cos(walkPhase);
    P.bodyY = Math.abs(swing) * 0.085 * amp - 0.02 * amp;
    P.bodyRX = 0.08 * amp;
    P.bodyRY = stride * 0.09 * amp;      // hips twist with the stride
    P.bodyRZ = stride * 0.045 * amp;
    P.lLegX = stride * 0.78 * amp;
    P.rLegX = -stride * 0.78 * amp;
    // The swinging leg lifts its knee; the planted one stays almost straight
    P.lKnee = Math.max(0, -swing) * 0.85 * amp;
    P.rKnee = Math.max(0, swing) * 0.85 * amp;
    P.lArmX = -stride * 0.7 * amp - 0.06; P.rArmX = stride * 0.7 * amp - 0.06;
    P.lArmZ = -0.04 - Math.abs(stride) * 0.04 * amp; P.rArmZ = 0.04 + Math.abs(stride) * 0.04 * amp;
    P.headRY = -stride * 0.06 * amp + Math.sin(walkPhase * 0.5) * 0.04;
    P.headRX = -0.02;
    rate = 26;
  } else {
    // Idle that never freezes: breathing, slow weight shift between the feet,
    // a soft knee on the free leg, arms swaying and the head looking around.
    const t = elapsed + seed;
    const breath = Math.sin(t * 2.4);
    const shift = Math.sin(t * 0.75);       // -1 = weight on the left foot, +1 = right
    P.bodyY = breath * 0.014 - 0.012;
    P.bodyRX = 0.02 + breath * 0.012;
    P.bodyRZ = shift * 0.04;
    P.bodyRY = Math.sin(t * 0.43) * 0.05;
    P.lKnee = 0.1 + Math.max(0, shift) * 0.22;
    P.rKnee = 0.1 + Math.max(0, -shift) * 0.22;
    P.lLegX = -0.04 - Math.max(0, shift) * 0.08;
    P.rLegX = -0.04 - Math.max(0, -shift) * 0.08;
    P.lLegZ = -0.04 - Math.max(0, -shift) * 0.03;
    P.rLegZ = 0.04 + Math.max(0, shift) * 0.03;
    if (options?.talking) {
      P.rArmX = -0.9 + Math.sin(t * 9.0) * 0.32; P.rArmZ = 0.18 + Math.sin(t * 4.5) * 0.08;
      P.lArmX = -0.32 + Math.cos(t * 7.0) * 0.18; P.lArmZ = -0.16;
      P.headRX = Math.sin(t * 7.5) * 0.07;
      P.headRY = Math.sin(t * 3.2) * 0.14;
      P.headRZ = Math.sin(t * 2.1) * 0.05;
    } else {
      P.lArmX = Math.sin(t * 1.3) * 0.07 - 0.05 + breath * 0.03;
      P.rArmX = Math.sin(t * 1.3 + 1.9) * 0.07 - 0.05 - breath * 0.03;
      P.lArmZ = -0.03 - Math.max(0, shift) * 0.03 - breath * 0.012;
      P.rArmZ = 0.03 + Math.max(0, -shift) * 0.03 + breath * 0.012;
      // Glances around: a slow wander plus an occasional quicker look
      P.headRY = Math.sin(t * 0.55) * 0.2 + Math.sin(t * 1.7) * 0.05;
      P.headRX = Math.sin(t * 0.9) * 0.05 - 0.02;
      P.headRZ = -shift * 0.04;
    }
  }

  // Ease every channel toward its target so no pose (glide, airplane, dance…) ever
  // sticks after its state ends, and state changes blend instead of snapping.
  const k = dt > 0 ? 1 - Math.exp(-rate * dt) : 1;
  const ease = (o: THREE.Object3D, x: number, y: number, z: number) => {
    o.rotation.x += (x - o.rotation.x) * k;
    o.rotation.y += (y - o.rotation.y) * k;
    o.rotation.z += (z - o.rotation.z) * k;
  };
  rig.bodyPivot.position.y += (P.bodyY - rig.bodyPivot.position.y) * k;
  ease(rig.bodyPivot, P.bodyRX, P.bodyRY, P.bodyRZ);
  ease(rig.headGroup, P.headRX, P.headRY, P.headRZ);
  ease(rig.leftArm, P.lArmX, 0, P.lArmZ);
  ease(rig.rightArm, P.rArmX, 0, P.rArmZ);
  ease(rig.leftLeg, P.lLegX, 0, P.lLegZ);
  ease(rig.rightLeg, P.rLegX, 0, P.rLegZ);
  // Extra knee bend read by the skeleton sync (glbCharacter.ts)
  const lk = (rig.leftLeg.userData.kneeExtra as number | undefined) ?? 0;
  const rk = (rig.rightLeg.userData.kneeExtra as number | undefined) ?? 0;
  rig.leftLeg.userData.kneeExtra = lk + (P.lKnee - lk) * k;
  rig.rightLeg.userData.kneeExtra = rk + (P.rKnee - rk) * k;
}

const _pose = {
  bodyY: 0, bodyRX: 0, bodyRY: 0, bodyRZ: 0,
  headRX: 0, headRY: 0, headRZ: 0,
  lArmX: 0, lArmZ: 0, rArmX: 0, rArmZ: 0,
  lLegX: 0, lLegZ: 0, rLegX: 0, rLegZ: 0,
  lKnee: 0, rKnee: 0,
};

/**
 * Equips visible 3D upgrade props onto the player's character rig (both for
 * live Bazar preview and permanently during gameplay once purchased).
 */
export function applyUpgradeVisuals(
  rig: AnimatedCharacterRig,
  upgrades: ShopUpgradeId[],
): void {
  const containers: THREE.Object3D[] = [
    rig.root,
    rig.bodyPivot,
    rig.leftArm,
    rig.rightArm,
    rig.leftLeg,
    rig.rightLeg,
  ];
  for (const parent of containers) {
    for (let i = parent.children.length - 1; i >= 0; i--) {
      if (parent.children[i].userData?.isUpgradeVisual) {
        parent.remove(parent.children[i]);
      }
    }
  }

  const tag = <T extends THREE.Object3D>(obj: T): T => {
    obj.userData.isUpgradeVisual = true;
    return obj;
  };

  // 1. Megáfono del Pueblo -> 3D blue/white megaphone held in right hand
  if (upgrades.includes('megafono')) {
    const megaGroup = tag(new THREE.Group());
    megaGroup.position.set(0.02, -0.52, 0.14);

    const coneMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.32,
      metalness: 0.25,
    });
    const whiteMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.4,
      metalness: 0.1,
    });
    const handleMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.7,
    });
    const waveMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.78,
    });

    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.048, 0.34, 14), coneMat);
    cone.rotation.x = Math.PI / 2;
    cone.position.set(0, 0.03, 0.14);
    cone.castShadow = true;

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.018, 8, 16), whiteMat);
    rim.position.set(0, 0.03, 0.31);

    const backCap = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.09, 12), whiteMat);
    backCap.rotation.x = Math.PI / 2;
    backCap.position.set(0, 0.03, -0.04);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.14, 0.055), handleMat);
    grip.position.set(0, -0.05, 0.03);
    grip.rotation.x = -0.2;

    const waveRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.012, 8, 18), waveMat);
    waveRing.position.set(0, 0.03, 0.38);

    megaGroup.add(cone, rim, backCap, grip, waveRing);
    rig.rightArm.add(megaGroup);
  }

  // 2. Botas de Marcha -> Reinforced emerald & gold speed boots on both feet
  if (upgrades.includes('zapatos_marcha')) {
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.38,
      metalness: 0.22,
    });
    const soleGlowMat = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x22c55e,
      emissiveIntensity: 0.55,
      roughness: 0.3,
    });
    const goldWingMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.28,
      metalness: 0.65,
    });

    const addBoot = (leg: THREE.Group, side: -1 | 1) => {
      const grp = tag(new THREE.Group());
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.16, 0.30), bootMat);
      upper.position.set(0, -0.66, 0.055);
      upper.castShadow = true;

      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.092, 0.11, 12), bootMat);
      cuff.position.set(0, -0.56, 0.01);

      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.045, 0.32), soleGlowMat);
      sole.position.set(0, -0.745, 0.06);

      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.075, 0.14), goldWingMat);
      wing.position.set(side * 0.102, -0.63, -0.02);
      wing.rotation.x = 0.28;

      grp.add(upper, cuff, sole, wing);
      leg.add(grp);
    };

    addBoot(rig.leftLeg, -1);
    addBoot(rig.rightLeg, 1);
  }

  // 3. Aguante Comunitario -> Tricolor shield on left forearm + glowing base halo
  if (upgrades.includes('escudo_pueblo')) {
    const shieldGroup = tag(new THREE.Group());
    shieldGroup.position.set(-0.11, -0.36, 0.09);
    shieldGroup.rotation.y = -Math.PI / 2 + 0.35;

    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.25,
      metalness: 0.7,
    });
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.038, 18), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.castShadow = true;

    const stripeColors = [0xfacc15, 0x1d4ed8, 0xdc2626];
    stripeColors.forEach((hex, idx) => {
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.11, 0.045),
        new THREE.MeshStandardMaterial({ color: hex, roughness: 0.35, metalness: 0.15 }),
      );
      band.position.set(0, (1 - idx) * 0.105, 0.008);
      shieldGroup.add(band);
    });

    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), rimMat);
    boss.scale.set(1, 1, 0.55);
    boss.position.set(0, 0, 0.032);

    shieldGroup.add(rim, boss);
    rig.leftArm.add(shieldGroup);

    const aura = tag(
      new THREE.Mesh(
        new THREE.RingGeometry(0.56, 0.68, 28),
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        }),
      ),
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.04;
    rig.root.add(aura);
  }

  // 4. Red de Cacerolazo -> Gleaming steel cooking pot + wooden spoon
  if (upgrades.includes('caja_cacerolas')) {
    const potGroup = tag(new THREE.Group());
    const hasShield = upgrades.includes('escudo_pueblo');
    potGroup.position.set(hasShield ? 0.06 : 0, -0.52, 0.17);

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xd4d4d8,
      roughness: 0.22,
      metalness: 0.82,
    });
    const goldRimMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.3,
      metalness: 0.6,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x92400e,
      roughness: 0.72,
    });

    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.125, 0.13, 16), steelMat);
    pot.rotation.x = Math.PI / 3;
    pot.castShadow = true;

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.014, 8, 18), goldRimMat);
    rim.rotation.x = Math.PI / 2 + Math.PI / 3;
    rim.position.set(0, 0.032, 0.056);

    const handleL = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.009, 6, 10), steelMat);
    handleL.position.set(-0.15, 0, 0);
    const handleR = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.009, 6, 10), steelMat);
    handleR.position.set(0.15, 0, 0);

    const spoonHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 8), woodMat);
    spoonHandle.position.set(0.08, 0.10, 0.07);
    spoonHandle.rotation.z = -0.55;
    const spoonHead = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), woodMat);
    spoonHead.scale.set(0.8, 1.3, 0.45);
    spoonHead.position.set(0.01, 0.02, 0.09);

    potGroup.add(pot, rim, handleL, handleR, spoonHandle, spoonHead);
    rig.leftArm.add(potGroup);
  }
}
