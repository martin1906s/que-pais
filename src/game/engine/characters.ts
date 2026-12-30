import * as THREE from 'three';
import type { CharacterLook, ShopUpgradeId } from '../types';
import { disposeOwnedObject, markSharedGeometry, markSharedMaterial, markSharedTexture } from './assetCache';
import { attachChullaGlbAsync } from './glbCharacter';
import { releaseRiderRig } from './riderPose';
import {
  getCharacterGeometry,
  hasHeroCane,
  JOINT_DEFS,
  type CharacterRole,
  type JointName,
  type Slot,
} from './characterMesh';
import { createFabricBumpTexture, createSkinBumpTexture } from './textures';

let _fabricBump: THREE.CanvasTexture | null = null;
let _skinBump: THREE.CanvasTexture | null = null;
function getFabricBump(): THREE.CanvasTexture {
  if (!_fabricBump) {
    _fabricBump = markSharedTexture(createFabricBumpTexture());
  }
  return _fabricBump;
}
function getSkinBump(): THREE.CanvasTexture {
  if (!_skinBump) {
    _skinBump = markSharedTexture(createSkinBumpTexture());
  }
  return _skinBump;
}

export function getSharedCharacterBumpMaps(): {
  fabric: THREE.CanvasTexture;
  skin: THREE.CanvasTexture;
} {
  return { fabric: getFabricBump(), skin: getSkinBump() };
}

export type CharacterJoints = Record<JointName, THREE.Object3D>;

export interface AnimatedCharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  joints: CharacterJoints;
  shadowMesh: THREE.Mesh;
  hitFlashTimer: number;
  baseMaterials: THREE.MeshStandardMaterial[];
  scaleX: number;
  scaleY: number;
  scaleZ: number;
}

const SHADOW_GEO = markSharedGeometry(new THREE.PlaneGeometry(1.1, 1.1));

let _weave: THREE.CanvasTexture | null = null;
let _straw: THREE.CanvasTexture | null = null;

function createWeaveTexture(cell: number, contrast: number, repeat: number): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const over = (x / cell + y / cell) % 2 === 0 ? 0 : 1;
      const noise = ((x * 37 + y * 91) % 17) / 17;
      const v = Math.round(255 - contrast * (over * 0.7 + noise * 0.3));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, cell, cell);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 4;
  return tex;
}

function createSlotMaterial(slot: Slot, physical = true): THREE.MeshStandardMaterial {
  let baseEmissiveHex = 0x000000;
  let baseEmissiveIntensity = 0;
  let mat: THREE.MeshStandardMaterial;
  if (slot === 'cloth') {
    if (!_weave) {
      _weave = markSharedTexture(createWeaveTexture(2, 28, 3.2));
    }
    if (physical) {
      // Physical velvet/wool sheen makes coats, ponchos, and shirts read like real woven fabric instead of plastic
      mat = new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        map: _weave,
        roughness: 0.9,
        metalness: 0,
        sheen: 0.48,
        sheenRoughness: 0.72,
        sheenColor: new THREE.Color(0xe2e8f0),
        side: THREE.DoubleSide,
      });
    } else {
      mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: _weave,
        roughness: 0.9,
        metalness: 0,
        side: THREE.DoubleSide,
      });
    }
  } else if (slot === 'straw') {
    if (!_straw) {
      _straw = markSharedTexture(createWeaveTexture(4, 52, 2.4));
    }
    mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: _straw,
      roughness: 0.82,
      metalness: 0,
      side: THREE.DoubleSide,
    });
  } else if (slot === 'skin') {
    baseEmissiveHex = 0x3a1c12;
    baseEmissiveIntensity = 0.14;
    if (physical) {
      // Soft micro-sheen + subtle skin pore bump + warm subsurface bounce for lifelike faces & hands
      mat = new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.58,
        metalness: 0.01,
        sheen: 0.24,
        sheenRoughness: 0.75,
        sheenColor: new THREE.Color(0xfcd5b5),
        clearcoat: 0.06,
        clearcoatRoughness: 0.55,
        emissive: baseEmissiveHex,
        emissiveIntensity: baseEmissiveIntensity,
      });
    } else {
      mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.58,
        metalness: 0.01,
        emissive: baseEmissiveHex,
        emissiveIntensity: baseEmissiveIntensity,
      });
    }
  } else if (slot === 'leather') {
    if (physical) {
      mat = new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.38,
        metalness: 0.05,
        clearcoat: 0.14,
        clearcoatRoughness: 0.45,
        side: THREE.DoubleSide,
      });
    } else {
      mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.38,
        metalness: 0.05,
        side: THREE.FrontSide,
      });
    }
  } else if (slot === 'gloss') {
    if (physical) {
      // Moist clearcoat for expressive eyes and polished eyeglasses
      mat = new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.08,
        metalness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        side: THREE.DoubleSide,
      });
    } else {
      mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.08,
        metalness: 0.06,
        side: THREE.FrontSide,
      });
    }
  } else if (slot === 'metal') {
    mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.3,
      metalness: 0.88,
    });
  } else {
    baseEmissiveHex = 0xfbbf24;
    baseEmissiveIntensity = 0.9;
    mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.4,
      metalness: 0,
      emissive: baseEmissiveHex,
      emissiveIntensity: baseEmissiveIntensity,
    });
  }
  mat.userData.baseEmissiveHex = baseEmissiveHex;
  mat.userData.baseEmissiveIntensity = baseEmissiveIntensity;
  return mat;
}

const sharedSlotMaterials = new Map<Slot, THREE.MeshStandardMaterial>();

function sharedSlotMaterial(slot: Slot): THREE.MeshStandardMaterial {
  let mat = sharedSlotMaterials.get(slot);
  if (!mat) {
    mat = markSharedMaterial(createSlotMaterial(slot, false));
    sharedSlotMaterials.set(slot, mat);
  }
  return mat;
}

function createSkeleton(parent: THREE.Object3D): CharacterJoints {
  const joints = {} as CharacterJoints;
  const rest = new Map<JointName, THREE.Vector3>();
  for (const [name, parentName, x, y, z] of JOINT_DEFS) {
    const joint = new THREE.Bone();
    joint.name = name;
    const at = new THREE.Vector3(x, y, z);
    rest.set(name, at);
    if (parentName) {
      joint.position.copy(at).sub(rest.get(parentName)!);
      joints[parentName].add(joint);
    } else {
      joint.position.copy(at);
      parent.add(joint);
    }
    joints[name] = joint;
  }
  return joints;
}

export function buildAnimatedCharacter(
  look: CharacterLook,
  role: CharacterRole,
  shadowTex: THREE.CanvasTexture,
  scale = 1.0,
  skinId?: string,
): AnimatedCharacterRig {
  const root = new THREE.Group();

  const shadowMesh = new THREE.Mesh(
    SHADOW_GEO,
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

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);
  const joints = createSkeleton(bodyPivot);
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(JOINT_DEFS.map((d) => joints[d[0]] as THREE.Bone));

  const geometry = getCharacterGeometry(look, role, skinId);
  const isHero = role === 'hero';
  const uniqueForFlash = isHero || role === 'enemy';
  const own = new Map<Slot, THREE.MeshStandardMaterial>();
  const material = (slot: Slot) => {
    if (!uniqueForFlash || slot === 'glow') return sharedSlotMaterial(slot);
    let mat = own.get(slot);
    // Skinned + MeshPhysicalMaterial (sheen/clearcoat) fails to render on some Windows ANGLE/D3D11 GPUs,
    // leaving only the plain-material parts (hat, belt, shoes, cane) visible. Always use MeshStandardMaterial.
    if (!mat) own.set(slot, (mat = createSlotMaterial(slot, false)));
    return mat;
  };

  for (const [slot, geo] of geometry.body) {
    markSharedGeometry(geo);
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    const mesh = new THREE.SkinnedMesh(geo, material(slot));
    mesh.name = `CharSlot_${slot}`;
    // Never cast shadows from SkinnedMesh: Three.js r187 depth-pass skinning triggers GL_INVALID_OPERATION (1282)
    // on Windows ANGLE/D3D11 GPUs and drops cloth/skin/straw invisible. Grounded contact shadowMesh handles character shadows.
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    bodyPivot.add(mesh);
    mesh.bind(skeleton, new THREE.Matrix4());
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.5);
  }
  // Compute bind inverses and GPU bone texture at identity pose before scaling root
  skeleton.calculateInverses();
  skeleton.computeBoneTexture();
  if (skeleton.boneTexture) skeleton.boneTexture.needsUpdate = true;

  const handRest = JOINT_DEFS.find((d) => d[0] === 'handR')!;
  const gripGroup = (name: string, parts: Array<[Slot, THREE.BufferGeometry]>): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.name = name;
    pivot.position.set(-0.013, -0.07, 0.008);
    for (const [slot, geo] of parts) {
      const mesh = new THREE.Mesh(geo, material(slot));
      mesh.position.set(-handRest[2], -handRest[3], -handRest[4]).sub(pivot.position);
      mesh.castShadow = true;
      pivot.add(mesh);
    }
    joints.handR.add(pivot);
    return pivot;
  };

  const prop = gripGroup('Prop_Hand', geometry.prop);
  const cane = gripGroup('Prop_Cane', geometry.cane);
  root.userData._hasCane = hasHeroCane(role, skinId);
  cane.visible = Boolean(root.userData._hasCane);
  root.userData.caneGroup = cane;
  root.userData.uprightProps = geometry.propUpright ? [prop, cane] : [cane];
  root.userData.propHold = geometry.propHold;
  root.userData.stride = geometry.stride;

  root.scale.setScalar(scale);

  const rig: AnimatedCharacterRig = {
    root,
    bodyPivot,
    headGroup: joints.head,
    leftArm: joints.shoulderL,
    rightArm: joints.shoulderR,
    leftLeg: joints.hipL,
    rightLeg: joints.hipR,
    joints,
    shadowMesh,
    hitFlashTimer: 0,
    baseMaterials: [...own.values()],
    scaleX: 1,
    scaleY: 1,
    scaleZ: 1,
  };
  attachChullaGlbAsync(rig, look, skinId, getFabricBump(), getSkinBump(), role);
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
    swimming?: boolean;
    wading?: boolean;
    baseScale?: number;
  },
): void {
  const baseScale = options?.baseScale ?? 1.0;
  if (rig.root.userData.riding) releaseRiderRig(rig);

  if (rig.hitFlashTimer > 0) {
    rig.hitFlashTimer = Math.max(0, rig.hitFlashTimer - dt);
    const flashOn = rig.hitFlashTimer > 0;
    for (let i = 0; i < rig.baseMaterials.length; i++) {
      const m = rig.baseMaterials[i];
      if (flashOn) {
        m.emissive.setHex(0xffffff);
        m.emissiveIntensity = 0.65;
      } else {
        m.emissive.setHex((m.userData.baseEmissiveHex as number | undefined) ?? 0x000000);
        m.emissiveIntensity = (m.userData.baseEmissiveIntensity as number | undefined) ?? 0;
      }
    }
  }

  const recover = 1 - Math.exp(-14 * dt);
  rig.scaleX += (1 - rig.scaleX) * recover;
  rig.scaleY += (1 - rig.scaleY) * recover;
  rig.scaleZ += (1 - rig.scaleZ) * recover;
  rig.root.scale.set(baseScale * rig.scaleX, baseScale * rig.scaleY, baseScale * rig.scaleZ);

  const moving = speed >= 0.15;
  const amp = Math.min(1, speed / 7.5);
  const seed = (rig.root.id * 2.399) % (Math.PI * 2);
  const P = _pose;
  Object.assign(P, REST_POSE);
  let rate = 16;
  let grounded = true;

  if (options?.stunned) {
    P.bodyY = Math.abs(Math.sin(elapsed * 16)) * 0.04;
    P.bodyRZ = Math.sin(elapsed * 22) * 0.08;
    P.spineRZ = Math.sin(elapsed * 22 + 0.8) * 0.12;
    P.headRY = Math.sin(elapsed * 18) * 0.38;
    P.lArmX = -2.0; P.rArmX = -2.0;
    P.lArmZ = -0.35; P.rArmZ = 0.35;
    P.lElbow = 1.5; P.rElbow = 1.5;
    P.lLegX = 0.14; P.rLegX = -0.14;
    P.lKnee = 0.35; P.rKnee = 0.35;
    P.grip = 0.6;
    rate = 24;
  } else if (options?.swimming) {
    grounded = false;
    if (moving) {
      const t = elapsed * 5.2;
      const stroke = Math.sin(t);
      const kick = Math.sin(elapsed * 11);
      P.bodyRX = 1.15; P.bodyY = 0.56; P.bodyZ = -0.7;
      P.bodyRZ = stroke * 0.12;
      P.spineRY = stroke * 0.14;
      P.lArmX = -1.75 + stroke * 1.25; P.rArmX = -1.75 - stroke * 1.25;
      P.lArmZ = -0.2 - Math.max(0, Math.cos(t)) * 0.55;
      P.rArmZ = 0.2 + Math.max(0, -Math.cos(t)) * 0.55;
      P.lElbow = 0.25 + Math.max(0, Math.cos(t)) * 1.1;
      P.rElbow = 0.25 + Math.max(0, -Math.cos(t)) * 1.1;
      P.lLegX = 0.08 + kick * 0.38; P.rLegX = 0.08 - kick * 0.38;
      P.lKnee = 0.2 + Math.max(0, -kick) * 0.45; P.rKnee = 0.2 + Math.max(0, kick) * 0.45;
      P.headRX = -0.95;
    } else {
      const t = elapsed * 3.4 + seed;
      P.bodyRX = 0.2; P.bodyY = -0.2;
      P.lArmX = -0.8 + Math.sin(t) * 0.2; P.rArmX = -0.8 + Math.sin(t) * 0.2;
      P.lArmZ = -0.95 - Math.cos(t) * 0.3; P.rArmZ = 0.95 + Math.cos(t) * 0.3;
      P.lElbow = 0.7 + Math.cos(t) * 0.25; P.rElbow = 0.7 + Math.cos(t) * 0.25;
      P.lLegX = -0.35 + Math.sin(t) * 0.35; P.rLegX = -0.35 - Math.sin(t) * 0.35;
      P.lKnee = 0.8 - Math.sin(t) * 0.35; P.rKnee = 0.8 + Math.sin(t) * 0.35;
      P.headRX = -0.18;
    }
    P.lAnkle = P.bodyRX + 0.5; P.rAnkle = P.bodyRX + 0.5;
    rate = 14;
  } else if (options?.wading && moving) {
    const s = Math.sin(walkPhase);
    const c = Math.cos(walkPhase);
    P.bodyRX = 0.1; P.spineRX = 0.1; P.spineRY = -s * 0.2;
    P.lLegX = -0.3 + s * 0.55; P.rLegX = -0.3 - s * 0.55;
    P.lKnee = 0.2 + Math.max(0, -c) * 1.6; P.rKnee = 0.2 + Math.max(0, c) * 1.6;
    P.lArmX = -s * 0.45; P.rArmX = s * 0.45;
    P.lArmZ = -0.5; P.rArmZ = 0.5;
    P.lElbow = 0.5; P.rElbow = 0.5;
    rate = 16;
  } else if (options?.dancing) {
    const beat = elapsed * 8.5 + seed;
    const bounce = Math.abs(Math.sin(beat));
    P.bodyY = bounce * 0.05;
    P.bodyRY = Math.sin(beat * 0.5) * 0.3;
    P.pelvisRZ = Math.sin(beat) * 0.14;
    P.pelvisRY = Math.sin(beat) * 0.18;
    P.spineRZ = -Math.sin(beat) * 0.17;
    P.spineRY = -Math.sin(beat) * 0.22;
    P.lArmX = -0.9 + Math.sin(beat) * 0.75;
    P.lArmZ = -0.55 - Math.cos(beat) * 0.3;
    P.rArmX = -0.9 - Math.sin(beat) * 0.75;
    P.rArmZ = 0.55 + Math.cos(beat) * 0.3;
    P.lElbow = 1.25 + Math.cos(beat) * 0.4;
    P.rElbow = 1.25 - Math.cos(beat) * 0.4;
    P.lLegX = -0.08 + Math.sin(beat) * 0.22; P.rLegX = -0.08 - Math.sin(beat) * 0.22;
    P.lKnee = 0.12 + (1 - bounce) * 0.55; P.rKnee = 0.12 + (1 - bounce) * 0.55;
    P.headRX = Math.sin(beat * 2) * 0.09; P.headRY = Math.sin(beat) * 0.22; P.headRZ = Math.cos(beat) * 0.1;
    rate = 22;
  } else if (options?.celebratingGoal) {
    const run = Math.sin(elapsed * 14);
    P.bodyY = Math.abs(Math.sin(elapsed * 12)) * 0.1;
    P.bodyRX = 0.1; P.bodyRZ = Math.sin(elapsed * 7) * 0.14;
    P.spineRX = 0.08; P.spineRZ = Math.sin(elapsed * 7) * 0.08;
    P.lArmX = -0.15; P.lArmZ = -1.45; P.rArmX = -0.15; P.rArmZ = 1.45;
    P.lElbow = 0.12; P.rElbow = 0.12;
    P.lLegX = run * 0.75; P.rLegX = -run * 0.75;
    P.lKnee = 0.25 + Math.max(0, -Math.cos(elapsed * 14)) * 1.3;
    P.rKnee = 0.25 + Math.max(0, Math.cos(elapsed * 14)) * 1.3;
    P.headRX = -0.24; P.headRY = Math.sin(elapsed * 5) * 0.25;
    P.grip = -0.25;
    rate = 22;
    grounded = false;
  } else if (options?.cheering) {
    const hop = Math.abs(Math.sin(elapsed * 8 + seed));
    P.bodyY = hop * 0.07;
    P.spineRZ = Math.sin(elapsed * 6 + seed) * 0.06;
    P.spineRX = -0.04;
    P.lArmX = -2.45 + Math.sin(elapsed * 11 + seed) * 0.2; P.lArmZ = -0.24;
    P.rArmX = -2.55 + Math.cos(elapsed * 11 + seed) * 0.2; P.rArmZ = 0.24;
    P.lElbow = 0.4 + Math.sin(elapsed * 11 + seed) * 0.25;
    P.rElbow = 0.22;
    P.lLegX = Math.sin(walkPhase) * 0.4 * amp; P.rLegX = -Math.sin(walkPhase) * 0.4 * amp;
    P.lKnee = 0.05 + (1 - hop) * 0.3; P.rKnee = 0.05 + (1 - hop) * 0.3;
    P.headRX = -0.12; P.headRY = Math.sin(elapsed * 4 + seed) * 0.14;
    P.grip = 0.5;
    rate = 20;
  } else if (options?.inAir) {
    grounded = false;
    P.spineRX = 0.08; P.bodyRX = 0.06;
    P.lArmX = -0.75; P.rArmX = -0.95; P.lArmZ = -0.45; P.rArmZ = 0.45;
    P.lElbow = 0.85; P.rElbow = 0.7;
    P.lLegX = -0.75; P.rLegX = 0.12;
    P.lKnee = 1.2; P.rKnee = 0.65;
    P.lAnkle = 0.15; P.rAnkle = 0.4;
    P.headRX = -0.06;
    rate = 18;
  } else if (options?.dashing) {
    P.bodyRX = 0.2; P.spineRX = 0.26;
    P.lArmX = 0.95; P.rArmX = 0.95; P.lArmZ = -0.22; P.rArmZ = 0.22;
    P.lElbow = 0.35; P.rElbow = 0.35;
    P.lLegX = -0.95; P.rLegX = 0.55;
    P.lKnee = 1.0; P.rKnee = 0.5;
    P.rAnkle = 0.3;
    P.headRX = -0.3;
    P.grip = 0.6;
    rate = 24;
  } else if (options?.charging) {
    P.bodyRX = 0.1; P.spineRX = 0.18; P.spineRZ = Math.sin(elapsed * 30) * 0.05;
    P.lArmX = -0.7; P.rArmX = -0.7; P.lArmZ = -0.2; P.rArmZ = 0.2;
    P.lElbow = 1.55; P.rElbow = 1.55;
    P.lLegX = -0.6; P.rLegX = -0.18;
    P.lKnee = 0.85; P.rKnee = 0.75;
    P.headRX = -0.16;
    P.grip = 0.9;
    rate = 20;
  } else if (moving) {
    const s = Math.sin(walkPhase);
    const c = Math.cos(walkPhase);
    const sLag = Math.sin(walkPhase - 0.38);
    const moveBlend = THREE.MathUtils.smoothstep(speed, 0.15, 0.9);
    const run = THREE.MathUtils.smoothstep(speed, 3.0, 6.8);
    const strideScale = (rig.root.userData.stride as number | undefined) ?? 1;
    const reach = THREE.MathUtils.lerp(0.28 + 0.2 * Math.min(1, speed / 3.0), 0.72, run) * strideScale * moveBlend;
    const lift = THREE.MathUtils.lerp(0.92, 1.6, run) * strideScale * moveBlend;
    const stance = THREE.MathUtils.lerp(0.06, 0.26, run) * moveBlend;
    const footPlantBob = Math.abs(s);
    P.bodyY = (0.028 * moveBlend + run * 0.068) * footPlantBob;
    P.bodyRX = (0.024 + amp * 0.055 + run * 0.065) * moveBlend;
    P.pelvisRY = -s * (0.095 + run * 0.085) * moveBlend;
    P.pelvisRZ = c * 0.048 * (1 - run * 0.35) * moveBlend;
    P.spineRY = s * (0.21 + run * 0.22) * moveBlend;
    P.spineRZ = -c * 0.042 * moveBlend;
    P.spineRX = (0.03 + amp * 0.07 + run * 0.11 + Math.cos(walkPhase * 2) * (0.016 + run * 0.022)) * moveBlend;
    P.breath = 0.5 + 0.35 * Math.sin((elapsed + seed) * (2.2 + run * 2.4));
    P.clavRY = s * (0.065 + run * 0.055) * moveBlend;
    P.lLegX = s * reach - run * 0.14;
    P.rLegX = -s * reach - run * 0.14;
    P.lKnee = 0.03 + stance + Math.pow(Math.max(0, -c), 1.3) * lift + Math.max(0, Math.sin(walkPhase * 2)) * 0.06 * moveBlend;
    P.rKnee = 0.03 + stance + Math.pow(Math.max(0, c), 1.3) * lift + Math.max(0, Math.sin(walkPhase * 2)) * 0.06 * moveBlend;
    P.lAnkle = (-Math.max(0, -s) * Math.max(0, -c) * 0.3 + Math.max(0, s) * 0.38 - Math.max(0, -s) * 0.14) * moveBlend;
    P.rAnkle = (-Math.max(0, s) * Math.max(0, c) * 0.3 + Math.max(0, -s) * 0.38 - Math.max(0, s) * 0.14) * moveBlend;
    P.lToe = -Math.max(0, s) * 0.5 * moveBlend;
    P.rToe = -Math.max(0, -s) * 0.5 * moveBlend;
    const swing = THREE.MathUtils.lerp(0.24 + 0.22 * amp, 0.96, run) * moveBlend;
    P.lArmX = -s * swing + run * 0.12;
    P.rArmX = s * swing + run * 0.12;
    P.lArmZ = -0.075 - run * 0.08 - Math.max(0, sLag) * 0.025 * moveBlend;
    P.rArmZ = 0.075 + run * 0.08 + Math.max(0, -sLag) * 0.025 * moveBlend;
    P.lElbow = THREE.MathUtils.lerp(0.18 + Math.max(0, sLag) * 0.48 * moveBlend + Math.max(0, -sLag) * 0.08 * moveBlend, 1.42 + sLag * 0.38, run);
    P.rElbow = THREE.MathUtils.lerp(0.18 + Math.max(0, -sLag) * 0.48 * moveBlend + Math.max(0, sLag) * 0.08 * moveBlend, 1.42 - sLag * 0.38, run);
    P.headRY = -(P.spineRY * 0.65 + P.pelvisRY * 0.55);
    P.headRX = (-0.02 - amp * 0.045 - run * 0.08) * moveBlend;
    P.grip = run * 0.7;
    grounded = run < 0.5;
    rate = 24;
  } else {
    const t = elapsed + seed;
    const breathWave = Math.sin(t * 1.85) + 0.22 * Math.sin(t * 3.7 - 0.5);
    const breath01 = 0.5 + breathWave * 0.42;
    const sway = Math.sin(t * 0.55) * 0.72 + Math.sin(t * 0.23 + 1.1) * 0.28;
    P.pelvisX = sway * 0.018;
    P.pelvisRZ = sway * 0.038;
    P.pelvisRY = Math.sin(t * 0.33 + 0.4) * 0.022;
    P.spineRZ = -sway * 0.034;
    P.spineRY = Math.sin(t * 0.41 + 0.6) * 0.048;
    P.spineRX = 0.012 + breathWave * 0.008;
    P.breath = breath01;
    P.lKnee = 0.03 + Math.max(0, sway) * 0.13;
    P.rKnee = 0.03 + Math.max(0, -sway) * 0.13;
    P.lLegX = -0.015 - Math.max(0, sway) * 0.055;
    P.rLegX = -0.015 - Math.max(0, -sway) * 0.055;
    P.lLegZ = -0.025 - sway * 0.022;
    P.rLegZ = 0.025 - sway * 0.022;
    if (options?.talking) {
      P.rArmX = -0.42 + Math.sin(t * 4.3) * 0.18; P.rArmZ = 0.16 + Math.sin(t * 2.7) * 0.08;
      P.lArmX = -0.14 + Math.cos(t * 3.4) * 0.12; P.lArmZ = -0.12;
      P.rElbow = 1.15 + Math.sin(t * 6.1) * 0.35;
      P.lElbow = 0.55 + Math.cos(t * 4.7) * 0.25;
      P.rWrist = Math.sin(t * 5.2) * 0.3;
      P.grip = -0.2;
      P.headRX = Math.sin(t * 5.5) * 0.06;
      P.headRY = Math.sin(t * 2.2) * 0.13;
      P.headRZ = Math.sin(t * 1.5) * 0.05;
    } else {
      P.lArmX = Math.sin(t * 0.85) * 0.032 - breathWave * 0.008;
      P.rArmX = Math.sin(t * 0.85 + 1.9) * 0.032 - breathWave * 0.008;
      P.lArmZ = -0.075 - breathWave * 0.014;
      P.rArmZ = 0.075 + breathWave * 0.014;
      P.lElbow = 0.16 + breathWave * 0.022;
      P.rElbow = 0.16 - breathWave * 0.018;
      // Occasional natural head glance (smooth hold-and-return every ~6.2s)
      const glancePeriod = 6.2;
      const glanceSlot = Math.floor(t / glancePeriod);
      const glancePhase = (t - glanceSlot * glancePeriod) / glancePeriod;
      const glanceEnv =
        THREE.MathUtils.smoothstep(glancePhase, 0.12, 0.24) *
        (1 - THREE.MathUtils.smoothstep(glancePhase, 0.42, 0.58));
      const glanceDir = Math.sin(glanceSlot * 2.17 + seed * 1.7);
      const glanceYaw = glanceDir * 0.34 * glanceEnv;
      const glancePitch = Math.cos(glanceSlot * 3.11 + seed) * 0.075 * glanceEnv;
      P.headRY = glanceYaw + Math.sin(t * 0.47) * 0.065;
      P.headRX = glancePitch + Math.sin(t * 0.78) * 0.024 - 0.01;
      P.headRZ = -sway * 0.028 - glanceYaw * 0.12;
    }
  }

  const k = dt > 0 ? 1 - Math.exp(-rate * dt) : 1;
  const J = rig.joints;
  const hold = (rig.root.userData.propHold as number | undefined) ?? 0;
  const lBend = Math.max(P.lElbow, moving ? 0 : drivenArmBend(rig.leftArm));
  const rBend = Math.max(P.rElbow, moving ? 0 : drivenArmBend(rig.rightArm), rig.root.userData.caneGroup?.visible ? 0.3 : hold);

  rig.bodyPivot.position.y += (P.bodyY - rig.bodyPivot.position.y) * k;
  rig.bodyPivot.position.z += (P.bodyZ - rig.bodyPivot.position.z) * k;
  easeRot(rig.bodyPivot, P.bodyRX, P.bodyRY, P.bodyRZ, k);
  easeRot(J.pelvis, 0, P.pelvisRY, P.pelvisRZ, k);
  easeRot(J.spineLower, P.spineRX * 0.4, P.spineRY * 0.2, P.spineRZ * 0.4, k);
  easeRot(J.spineMid, P.spineRX * 0.35, P.spineRY * 0.35, P.spineRZ * 0.35, k);
  J.spineMid.scale.set(1 + P.breath * 0.008, 1, 1 + P.breath * 0.015);
  easeRot(J.chest, P.spineRX * 0.25 - P.breath * 0.026, P.spineRY * 0.45, P.spineRZ * 0.25, k);
  J.chest.scale.set(1 + P.breath * 0.018, 1 + P.breath * 0.008, 1 + P.breath * 0.036);
  easeRot(J.neck, P.headRX * 0.35 - P.spineRX * 0.35, P.headRY * 0.35, P.headRZ * 0.35, k);
  easeRot(rig.headGroup, P.headRX * 0.65 - P.spineRX * 0.3, P.headRY * 0.65, P.headRZ * 0.65, k);
  easeRot(rig.leftArm, P.lArmX, 0, P.lArmZ, k);
  easeRot(rig.rightArm, P.rArmX, 0, P.rArmZ, k);
  easeRot(J.clavicleL, 0, P.clavRY, -shrugAmt(P.lArmZ) - shrugAmt(P.lArmX * 0.6) - P.breath * 0.028, k);
  easeRot(J.clavicleR, 0, P.clavRY, shrugAmt(P.rArmZ) + shrugAmt(P.rArmX * 0.6) + P.breath * 0.028, k);
  easeRot(J.elbowL, -lBend, 0, 0, k);
  easeRot(J.elbowR, -rBend, 0, 0, k);
  easeRot(J.wristL, -lBend * 0.1, 0, 0, k);
  easeRot(J.wristR, -rBend * 0.1 + P.rWrist, 0, 0, k);
  easeRot(J.fingersL, 0, 0, P.grip * 0.8, k);
  easeRot(J.fingerTipsL, 0, 0, P.grip, k);
  easeRot(J.thumbL, -P.grip * 0.15, 0, P.grip * 0.25, k);
  easeRot(J.thumbTipL, 0, 0, P.grip * 0.35, k);
  easeRot(J.fingersR, 0, 0, -P.grip * 0.8, k);
  easeRot(J.fingerTipsR, 0, 0, -P.grip, k);
  easeRot(J.thumbR, -P.grip * 0.15, 0, -P.grip * 0.25, k);
  easeRot(J.thumbTipR, 0, 0, -P.grip * 0.35, k);
  easeRot(rig.leftLeg, P.lLegX, 0, P.lLegZ, k);
  easeRot(rig.rightLeg, P.rLegX, 0, P.rLegZ, k);
  easeRot(J.kneeL, P.lKnee, 0, 0, k);
  easeRot(J.kneeR, P.rKnee, 0, 0, k);
  easeRot(J.ankleL, P.lAnkle - rig.leftLeg.rotation.x - J.kneeL.rotation.x - rig.bodyPivot.rotation.x, 0, -rig.leftLeg.rotation.z - J.pelvis.rotation.z, k);
  easeRot(J.ankleR, P.rAnkle - rig.rightLeg.rotation.x - J.kneeR.rotation.x - rig.bodyPivot.rotation.x, 0, -rig.rightLeg.rotation.z - J.pelvis.rotation.z, k);
  easeRot(J.toeL, P.lToe, 0, 0, k);
  easeRot(J.toeR, P.rToe, 0, 0, k);

  const sink = grounded ? Math.min(legDrop(rig.leftLeg, J.kneeL), legDrop(rig.rightLeg, J.kneeR)) : 0;
  const pelvisK = Math.min(1, k * 1.6);
  J.pelvis.position.x += (P.pelvisX - J.pelvis.position.x) * pelvisK;
  J.pelvis.position.y += (PELVIS_Y - sink - J.pelvis.position.y) * pelvisK;

  const upright = rig.root.userData.uprightProps as THREE.Object3D[] | undefined;
  if (upright) {
    const tilt = -(rig.rightArm.rotation.x + J.elbowR.rotation.x + J.wristR.rotation.x) - J.chest.rotation.x - J.spineMid.rotation.x - J.spineLower.rotation.x;
    for (let i = 0; i < upright.length; i++) upright[i].rotation.set(tilt, 0, -rig.rightArm.rotation.z);
  }

  rig.leftLeg.userData.kneeExtra = J.kneeL.rotation.x;
  rig.rightLeg.userData.kneeExtra = J.kneeR.rotation.x;
}

const PELVIS_Y = 0.95;
const THIGH = 0.42;
const SHIN = 0.41;

function easeRot(o: THREE.Object3D, x: number, y: number, z: number, k: number): void {
  o.rotation.x += (x - o.rotation.x) * k;
  o.rotation.y += (y - o.rotation.y) * k;
  o.rotation.z += (z - o.rotation.z) * k;
}

function drivenArmBend(arm: THREE.Object3D): number {
  return Math.max(0, Math.sin(Math.min(Math.PI, Math.max(0, -arm.rotation.x - 0.55) * 1.6))) * 0.75;
}

function shrugAmt(z: number): number {
  return Math.min(0.3, Math.max(0, Math.abs(z) - 0.5) * 0.25);
}

function legDrop(hip: THREE.Object3D, knee: THREE.Object3D): number {
  return THIGH * (1 - Math.cos(hip.rotation.x)) + SHIN * (1 - Math.cos(hip.rotation.x + knee.rotation.x));
}

const REST_POSE = {
  bodyY: 0, bodyZ: 0, bodyRX: 0, bodyRY: 0, bodyRZ: 0,
  pelvisX: 0, pelvisRY: 0, pelvisRZ: 0,
  spineRX: 0, spineRY: 0, spineRZ: 0, breath: 0,
  headRX: 0, headRY: 0, headRZ: 0,
  clavRY: 0,
  lArmX: 0, lArmZ: -0.075, rArmX: 0, rArmZ: 0.075,
  lElbow: 0.16, rElbow: 0.16, rWrist: 0, grip: 0,
  lLegX: 0, lLegZ: -0.02, rLegX: 0, rLegZ: 0.02,
  lKnee: 0.03, rKnee: 0.03, lAnkle: 0, rAnkle: 0, lToe: 0, rToe: 0,
};

const _pose = { ...REST_POSE };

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
    rig.joints.handR,
    rig.joints.handL,
    rig.joints.elbowL,
    rig.joints.ankleL,
    rig.joints.ankleR,
  ];
  for (const parent of containers) {
    for (let i = parent.children.length - 1; i >= 0; i--) {
      const child = parent.children[i];
      if (child.userData?.isUpgradeVisual) {
        disposeOwnedObject(child);
        parent.remove(child);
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
    megaGroup.position.set(0, -0.08, 0.02);
    megaGroup.scale.setScalar(0.72);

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
    rig.joints.handR.add(megaGroup);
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

    const addBoot = (ankle: THREE.Object3D, side: -1 | 1) => {
      const grp = tag(new THREE.Group());
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.13, 4, 12), bootMat);
      upper.rotation.x = Math.PI / 2;
      upper.scale.set(1, 1, 0.8);
      upper.position.set(0, -0.02, 0.055);
      upper.castShadow = true;

      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.055, 0.11, 14), bootMat);
      cuff.position.set(0, 0.04, 0);

      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.024, 0.27), soleGlowMat);
      sole.position.set(0, -0.068, 0.062);

      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.045, 0.1), goldWingMat);
      wing.position.set(side * 0.062, 0.03, -0.035);
      wing.rotation.x = 0.28;

      grp.add(upper, cuff, sole, wing);
      ankle.add(grp);
    };

    addBoot(rig.joints.ankleL, -1);
    addBoot(rig.joints.ankleR, 1);
  }

  // 3. Aguante Comunitario -> Tricolor shield on left forearm + glowing base halo
  if (upgrades.includes('escudo_pueblo')) {
    const shieldGroup = tag(new THREE.Group());
    shieldGroup.position.set(-0.07, -0.16, 0.04);
    shieldGroup.scale.setScalar(0.72);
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
    rig.joints.elbowL.add(shieldGroup);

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
    potGroup.position.set(hasShield ? 0.06 : 0, -0.09, 0.08);
    potGroup.scale.setScalar(0.72);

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
    rig.joints.handL.add(potGroup);
  }
}
