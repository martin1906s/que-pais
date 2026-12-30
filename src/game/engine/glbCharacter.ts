import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadCachedGltf, markSharedAssets, markSharedMaterial } from './assetCache';
import type { CharacterLook } from '../types';
import type { AnimatedCharacterRig } from './characters';
import { getClayNormalMap, getFeltTextures, getTweedTextures } from './photoTextures';

const CHULLA_GLB_URL = new URL('../../../assets/models/chulla_quiteno.glb', import.meta.url).href;
const OUTFITS_GLB_URL = new URL('../../../assets/models/pack_outfits_hats.glb', import.meta.url).href;
const EXTRA_SKINS_GLB_URL = new URL('../../../assets/models/pack_skins_extra.glb', import.meta.url).href;

export type CharacterRole = 'hero' | 'leader' | 'informant' | 'enemy' | 'ally';

interface GlbAssets {
  heroTemplate: THREE.Object3D;
  outfitsRoot: THREE.Object3D | null;
  extraSkinsRoot: THREE.Object3D | null;
}

let cachedAssets: GlbAssets | null = null;
let loadPromise: Promise<GlbAssets | null> | null = null;

/**
 * Guarantees every mesh has normals and a seamless tri-planar `uv` set. The hero GLB ships without
 * TEXCOORD_0, and tangent-space normal maps on UV-less meshes render black or vanish on some GPUs.
 */
export function ensureTriplanarUvs(root: THREE.Object3D, tileMetres = 0.35): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const geo = mesh.geometry;
    const pos = geo.getAttribute('position');
    if (!pos) return;
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    if (geo.getAttribute('uv')) return;
    const nor = geo.getAttribute('normal');
    const uvs = new Float32Array(pos.count * 2);
    const inv = 1 / tileMetres;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ax = Math.abs(nor.getX(i));
      const ay = Math.abs(nor.getY(i));
      const az = Math.abs(nor.getZ(i));
      if (ay >= ax && ay >= az) {
        uvs[i * 2] = x * inv;
        uvs[i * 2 + 1] = z * inv;
      } else if (ax >= az) {
        uvs[i * 2] = z * inv;
        uvs[i * 2 + 1] = y * inv;
      } else {
        uvs[i * 2] = x * inv;
        uvs[i * 2 + 1] = y * inv;
      }
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  });
}

function loadOne(url: string): Promise<THREE.Object3D | null> {
  return loadCachedGltf(url)
    .then((gltf) => {
      ensureTriplanarUvs(gltf.scene);
      gltf.scene.updateMatrixWorld(true);
      markSharedAssets(gltf.scene);
      return gltf.scene;
    })
    .catch((err) => {
      console.warn(`[glbCharacter] Could not load ${url}:`, err);
      return null;
    });
}

const REQUIRED_GLB_JOINTS = ['clavicleL', 'clavicleR', 'fingersL', 'fingersR', 'toeL', 'toeR'];

function loadAssets(): Promise<GlbAssets | null> {
  if (cachedAssets) return Promise.resolve(cachedAssets);
  if (!loadPromise) {
    loadPromise = loadOne(CHULLA_GLB_URL).then(async (heroScene) => {
      if (!heroScene || !REQUIRED_GLB_JOINTS.every((name) => heroScene.getObjectByName(name))) return null;
      const [outfitsScene, extraScene] = await Promise.all([
        loadOne(OUTFITS_GLB_URL),
        loadOne(EXTRA_SKINS_GLB_URL),
      ]);
      const heroTemplate = heroScene.getObjectByName('Chulla_Quiteno') ?? heroScene;
      const outfitsRoot = outfitsScene
        ? (outfitsScene.getObjectByName('Pack_Outfits_Hats') ?? outfitsScene)
        : null;
      const extraSkinsRoot = extraScene
        ? (extraScene.getObjectByName('Pack_Skins_Extra') ?? extraScene)
        : null;
      cachedAssets = { heroTemplate, outfitsRoot, extraSkinsRoot };
      return cachedAssets;
    });
  }
  return loadPromise;
}

export function preloadChullaGlb(): Promise<unknown> {
  return loadAssets();
}

export function supportsChullaGlb(_look: CharacterLook): boolean {
  return true;
}

function darkenHex(hex: number, factor: number): number {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return c.getHex();
}

function clearChildrenExcept(group: THREE.Object3D, keep: Set<THREE.Object3D>): void {
  for (let i = group.children.length - 1; i >= 0; i--) {
    const child = group.children[i];
    if (!keep.has(child)) group.remove(child);
  }
}

// Shared material pool for non-flashing static/crowd actors (saves GPU memory on mobile)
const sharedMatPool = new Map<string, THREE.MeshStandardMaterial>();

const _hsl = { h: 0, s: 0, l: 0 };
/** Palette colour as dyed wool: less saturated and a touch darker than the flat UI colour. */
function clothDye(hex: number): THREE.Color {
  const c = new THREE.Color(hex);
  c.getHSL(_hsl);
  return c.setHSL(_hsl.h, _hsl.s * 0.7, Math.min(_hsl.l * 0.92, 0.82));
}

function buildPaletteMaterials(
  look: CharacterLook,
  fabricBump: THREE.CanvasTexture | null,
  skinBump: THREE.CanvasTexture | null,
  uniqueForFlash: boolean,
) {
  const make = (
    color: number,
    roughness: number,
    metalness = 0.02,
    bumpKind: 'none' | 'fabric' | 'tweed' | 'skin' = 'none',
    bumpScale = 0.008,
    emissive = 0x000000,
    emissiveIntensity = 0,
  ) => {
    const key = `${color}_${roughness}_${metalness}_${bumpKind}_${emissive}`;
    if (!uniqueForFlash) {
      const hit = sharedMatPool.get(key);
      if (hit) return hit;
    }
    // Stop-motion look: clothes read as felt/wool, skin and hair as plasticine.
    void fabricBump;
    void skinBump;
    void bumpScale;
    let mat: THREE.MeshStandardMaterial;
    if (bumpKind === 'fabric' || bumpKind === 'tweed') {
      const cloth = bumpKind === 'tweed' ? getTweedTextures(4) : getFeltTextures(4);
      // Real cloth is dyed, not painted: mute the saturated palette colours a little
      const dyed = clothDye(color);
      // Sheen = the soft velvet rim light of felt and wool, the key cue of the puppet look
      mat = new THREE.MeshStandardMaterial({
        color: dyed,
        map: cloth.map,
        normalMap: cloth.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: Math.max(roughness, 0.88),
        metalness: 0,
        ...(emissive ? { emissive, emissiveIntensity } : {}),
      });
    } else if (bumpKind === 'skin') {
      mat = new THREE.MeshStandardMaterial({
        color,
        normalMap: getClayNormalMap(4),
        normalScale: new THREE.Vector2(0.9, 0.9),
        roughness: 0.6,
        metalness: 0,
        ...(emissive ? { emissive, emissiveIntensity } : {}),
      });
    } else {
      mat = new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        ...(emissive ? { emissive, emissiveIntensity } : {}),
      });
    }
    if (!uniqueForFlash) {
      markSharedMaterial(mat);
      sharedMatPool.set(key, mat);
    }
    return mat;
  };

  const coat = make(look.coatColor, 0.72, 0.03, 'tweed', 0.008);
  const coatDark = make(darkenHex(look.coatColor, 0.68), 0.76, 0.03, 'tweed', 0.008);
  const shirt = make(look.shirtColor ?? 0xf4f4f0, 0.80, 0.0, 'fabric', 0.005);
  const accent = make(look.accentColor, 0.56, 0.04, 'fabric', 0.006);
  const pants = make(look.pantsColor, 0.78, 0.02, 'tweed', 0.008);
  const shoe = make(0x4a2914, 0.3, 0.06);
  const sole = make(0x181210, 0.86, 0.0);
  const gold = make(0xe6b422, 0.24, 0.85);
  const silver = make(0xcbd5e1, 0.22, 0.86);
  const hat = make(look.hatColor, 0.84, 0.0, 'fabric', 0.009);
  const hatBand = make(
    look.hatBandColor ?? (look.accentColor === 0xfacc15 ? 0x14264f : darkenHex(look.accentColor, 0.65)),
    0.66,
    0.03,
    'fabric',
  );
  const skin = make(look.skinColor, 0.58, 0.0, 'skin', 0.004);
  const hair = make(look.hairColor ?? 0x1f1916, 0.72, 0.02, 'skin');
  const hairGray = make(0x94a3b8, 0.68, 0.02, 'skin');
  const dark = make(0x1e222b, 0.58, 0.05, 'fabric');
  const brown = make(0x4a2f1d, 0.65, 0.04);
  const white = make(0xf4f4f0, 0.78, 0.0, 'fabric');
  const eyeWhite = make(0xffffff, 0.14, 0.0);
  const eyeDark = make(0x1a120d, 0.08, 0.05);
  const mouth = make(0x7a3b2e, 0.65, 0.0, 'skin');
  const red = make(0xcc2929, 0.55, 0.05, 'fabric');
  const blue = make(0x1546a0, 0.55, 0.05, 'fabric');
  const yellow = make(0xf7c41f, 0.48, 0.06, 'fabric');
  const cyan = make(0x0ea5e9, 0.52, 0.04);
  const caneWood = make(0x5a2c16, 0.36, 0.04);
  const flame = make(0xffb703, 0.15, 0.0, 'none', 0, 0xff9f1c, 2.2);
  const navy = make(0x1e1b4b, 0.72, 0.04, 'fabric');
  const green = make(0x10b981, 0.55, 0.04, 'fabric');
  const pink = make(0xec4899, 0.34, 0.16);
  const orange = make(0xf97316, 0.55, 0.04, 'fabric');
  const khaki = make(0xa68a64, 0.80, 0.02, 'fabric', 0.008);
  const tie = make(look.tieColor ?? darkenHex(look.accentColor, 0.45), 0.7, 0.02, 'fabric');
  const horn = make(0x2a1a12, 0.35, 0.05);
  const blush = make(new THREE.Color(look.skinColor).lerp(new THREE.Color(0xd9605a), 0.12).getHex(), 0.6, 0.0, 'skin');

  return {
    coat,
    coatDark,
    shirt,
    accent,
    pants,
    shoe,
    sole,
    gold,
    silver,
    hat,
    hatBand,
    skin,
    hair,
    hairGray,
    dark,
    brown,
    white,
    eyeWhite,
    eyeDark,
    mouth,
    red,
    blue,
    yellow,
    cyan,
    caneWood,
    flame,
    navy,
    green,
    pink,
    orange,
    khaki,
    tie,
    horn,
    blush,
    pollera: make(look.outfitStyle === 'pollera' ? look.pantsColor : look.coatColor, 0.62, 0.04, 'fabric', 0.008),
    flashList: uniqueForFlash ? [coat, coatDark, shirt, accent, pants, hat, skin, hair] : [],
  };
}

type Palette = ReturnType<typeof buildPaletteMaterials>;

function assignPackMaterial(name: string, mats: Palette): THREE.MeshStandardMaterial {
  if (/OUT_Poncho_Main/.test(name)) return mats.coat;
  if (/OUT_Poncho_Accent_0/.test(name)) return mats.accent;
  if (/OUT_Poncho_Accent_1/.test(name)) return mats.gold;
  if (/OUT_Poncho_Collar/.test(name)) return mats.white;

  if (/OUT_Pollera_Main/.test(name)) return mats.pollera;
  if (/OUT_Pollera_Accent/.test(name)) return mats.gold;
  if (/OUT_Pollera_Trim/.test(name)) return mats.white;
  if (/OUT_Pollera_Shawl/.test(name)) return mats.accent;

  if (/OUT_Tunic_Main/.test(name)) return mats.coat;
  if (/OUT_Tunic_Accent/.test(name)) return mats.accent;
  if (/OUT_Tunic_Collar/.test(name)) return mats.gold;

  if (/OUT_Sash_Yellow/.test(name)) return mats.yellow;
  if (/OUT_Sash_Blue/.test(name)) return mats.blue;
  if (/OUT_Sash_Red/.test(name)) return mats.red;

  if (/OUT_Vest_Accent/.test(name)) return mats.gold;
  if (/OUT_Vest_/.test(name)) return mats.dark;

  if (/HAT_Bicorne_Accent/.test(name)) return mats.gold;
  if (/HAT_Bicorne_Cockade/.test(name)) return mats.red;
  if (/HAT_.*_Main/.test(name)) return mats.hat;
  if (/HAT_.*_Band/.test(name)) return mats.hatBand;
  if (/HAT_.*_Visor/.test(name)) return name.startsWith('HAT_Cap_') ? mats.hat : mats.dark;
  if (/HAT_PoliceCap_Accent/.test(name)) return mats.silver;
  if (/HAT_.*_Accent/.test(name)) return mats.gold;
  if (/HAT_FeatherBand_F_(\d+)/.test(name)) {
    const idx = Number(name.split('_').pop() ?? 0);
    return idx % 3 === 0 ? mats.red : idx % 3 === 1 ? mats.yellow : mats.cyan;
  }

  if (/HAIR_Banker/.test(name)) return mats.hairGray;
  if (/HAIR_Braids_Ribbon/.test(name)) return mats.accent;
  if (/HAIR_OtavaloBraid_Tie/.test(name)) return mats.coat;
  if (/HAIR_/.test(name)) return mats.hair;

  if (/PROP_Megaphone_Main/.test(name)) return mats.white;
  if (/PROP_Megaphone_Handle/.test(name)) return mats.red;
  if (/PROP_Mic_Head/.test(name)) return mats.silver;
  if (/PROP_Mic_Handle/.test(name)) return mats.dark;
  if (/PROP_Briefcase_Main/.test(name)) return mats.brown;
  if (/PROP_Briefcase_Handle/.test(name)) return mats.dark;
  if (/PROP_Briefcase_Clasp/.test(name)) return mats.gold;
  if (/PROP_Baton/.test(name)) return mats.dark;
  if (/PROP_Candle_Wax/.test(name)) return mats.white;
  if (/PROP_Candle_Flame/.test(name)) return mats.flame;

  if (/SKIN_.*_Navy/.test(name)) return mats.navy;
  if (/SKIN_.*_Red/.test(name)) return mats.red;
  if (/SKIN_.*_Yellow/.test(name)) return mats.yellow;
  if (/SKIN_.*_Green/.test(name)) return mats.green;
  if (/SKIN_.*_Blue/.test(name)) return mats.blue;
  if (/SKIN_.*_Pink/.test(name)) return mats.pink;
  if (/SKIN_.*_Orange/.test(name)) return mats.orange;
  if (/SKIN_.*_Khaki/.test(name)) return mats.khaki;
  if (/SKIN_.*_Brown/.test(name)) return mats.brown;
  if (/SKIN_.*_Dark/.test(name)) return mats.dark;
  if (/SKIN_.*_Gold/.test(name)) return mats.gold;
  if (/SKIN_.*_White/.test(name)) return mats.white;

  return mats.coat;
}

/**
 * Clones a modular piece from pack_outfits_hats.glb, strips its Spline showcase gallery offset
 * (centering X/Z and grounding bottom Y to 0), scales it by `s` (~0.01), and mounts it at `localPos`.
 */
function attachPackPiece(
  outfitsRoot: THREE.Object3D | null,
  pieceName: string,
  parent: THREE.Object3D,
  mats: Palette,
  s: number,
  localPos: [number, number, number],
  localRot: [number, number, number] = [0, 0, 0],
  extraScale: [number, number, number] = [1, 1, 1],
): THREE.Group | null {
  if (!outfitsRoot) return null;
  const src = outfitsRoot.getObjectByName(pieceName);
  if (!src) return null;

  const clone = src.clone(true);
  clone.position.set(0, 0, 0);
  const holder = new THREE.Group();
  holder.name = pieceName;
  const inner = new THREE.Group();
  inner.add(clone);
  holder.add(inner);
  holder.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(inner);
  const center = new THREE.Vector3();
  box.getCenter(center);

  inner.scale.set(s * extraScale[0], s * extraScale[1], s * extraScale[2]);
  inner.position.set(
    -center.x * s * extraScale[0],
    -box.min.y * s * extraScale[1],
    -center.z * s * extraScale[2],
  );

  clone.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.material = assignPackMaterial(m.name || pieceName, mats);
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });

  holder.position.set(localPos[0], localPos[1], localPos[2]);
  holder.rotation.set(localRot[0], localRot[1], localRot[2]);
  parent.add(holder);
  return holder;
}

function mountGlbOntoRig(
  assets: GlbAssets,
  rig: AnimatedCharacterRig,
  look: CharacterLook,
  role: CharacterRole,
  skinId: string | undefined,
  fabricBump: THREE.CanvasTexture | null,
  skinBump: THREE.CanvasTexture | null,
): void {
  const { heroTemplate, outfitsRoot, extraSkinsRoot } = assets;
  // SkeletonUtils.clone rebinds each SkinnedMesh to the cloned bones (Object3D.clone would not).
  const clone = cloneSkinned(heroTemplate);

  // Preserve clone's own Spline pivot offset (e.g. y=95.3) via wrapper so soles land strictly on y=0.
  const stage = new THREE.Group();
  const wrapper = new THREE.Group();
  wrapper.add(clone);
  stage.add(wrapper);
  stage.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(wrapper);
  const rawSize = new THREE.Vector3();
  const rawCenter = new THREE.Vector3();
  rawBox.getSize(rawSize);
  rawBox.getCenter(rawCenter);
  const targetHeight = 1.88;
  const s = rawSize.y > 0.001 ? targetHeight / rawSize.y : 0.01;

  wrapper.scale.setScalar(s);
  wrapper.position.set(-rawCenter.x * s, -rawBox.min.y * s, -rawCenter.z * s);
  stage.updateMatrixWorld(true);

  const meshes: THREE.Mesh[] = [];
  clone.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) meshes.push(obj as THREE.Mesh);
  });

  const uniqueForFlash = role === 'hero' || role === 'enemy';
  const mats = buildPaletteMaterials(look, fabricBump, skinBump, uniqueForFlash);
  const outfit = look.outfitStyle ?? 'jacket';
  const isPoncho = outfit === 'poncho';
  const isPollera = outfit === 'pollera';
  const isTunic = outfit === 'tunic';
  const isGuayabera = outfit === 'guayabera';

  const useBasePanama = look.hatStyle === 'panama';
  const showScarf = Boolean(look.hasScarf) || skinId === 'leyenda_tricolor';
  // Three-piece suit (vest, tie, collar points, flap pockets) for every jacket look;
  // a scarf replaces the tie.
  const isSuit = !(isGuayabera || isPoncho || isPollera || isTunic);
  const showTie = isSuit && !showScarf;
  const showCane =
    role === 'hero' &&
    (skinId === 'chulla_quiteno' || skinId === 'leyenda_tricolor' || skinId === 'alfarista_gala');

  // Plasticine moustache (like a stop-motion puppet): the chulla, historical leaders
  // and about a third of the other men; never with a pollera, braids or long hair.
  const feminine = isPollera || look.hairStyle === 'braids' || look.hairStyle === 'long';
  const showMustache =
    !feminine &&
    skinId !== 'diablo_huma' &&
    (role === 'hero'
      ? skinId === 'chulla_quiteno' || skinId === 'alfarista_gala'
      : role === 'leader' || ((look.coatColor ^ look.pantsColor) >>> 0) % 3 === 0);

  const keepPivots = new Set<THREE.Object3D>([
    rig.headGroup,
    rig.leftArm,
    rig.rightArm,
    rig.leftLeg,
    rig.rightLeg,
  ]);
  rig.bodyPivot.position.set(0, 0, 0);
  rig.bodyPivot.rotation.set(0, 0, 0);
  rig.bodyPivot.add(...keepPivots);
  clearChildrenExcept(rig.bodyPivot, keepPivots);
  for (const p of keepPivots) {
    clearChildrenExcept(p, new Set());
    p.rotation.set(0, 0, 0);
  }

  rig.headGroup.position.set(0, 1.40, 0);
  rig.leftArm.position.set(-0.26, 1.26, 0);
  rig.rightArm.position.set(0.26, 1.26, 0);
  rig.leftLeg.position.set(-0.125, 0.78, 0);
  rig.rightLeg.position.set(0.125, 0.78, 0);
  // Limb pivots sit on the model's own shoulder and hip joints, so props held in the
  // hand swing about the same point as the skinned arm.
  const jointPos = (bone: string) => {
    const b = clone.getObjectByName(bone);
    return b ? b.getWorldPosition(new THREE.Vector3()) : null;
  };
  for (const [pivot, bone] of [
    [rig.leftArm, 'upperarmL'],
    [rig.rightArm, 'upperarmR'],
    [rig.leftLeg, 'thighL'],
    [rig.rightLeg, 'thighR'],
  ] as const) {
    const at = jointPos(bone);
    if (at) pivot.position.copy(at);
  }
  // Hand-held props were placed for a hand at (0.26, -0.48, 0.03) from the shoulder.
  const handAt = jointPos('handR');
  const handShift = handAt
    ? handAt.sub(rig.rightArm.position).sub(new THREE.Vector3(0.26, -0.48, 0.03))
    : new THREE.Vector3();
  const inHand = (p: [number, number, number]): [number, number, number] => [
    p[0] + handShift.x,
    p[1] + handShift.y,
    p[2] + handShift.z,
  ];

  const prevParent = rig.bodyPivot.parent;
  stage.add(rig.bodyPivot);
  stage.updateMatrixWorld(true);

  // Skeleton (chulla_quiteno.glb is skinned: sleeves, hands, legs and shoes bend at
  // elbows and knees). The rig's limb pivots stay the animation controls; the bones
  // follow them every frame in syncCharacterSkeletons().
  const skinned: THREE.SkinnedMesh[] = [];
  let skeletonRoot: THREE.Object3D | null = null;
  clone.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) skinned.push(obj as THREE.SkinnedMesh);
    if ((obj as THREE.Bone).isBone && !(obj.parent as THREE.Bone | null)?.isBone) skeletonRoot = obj.parent;
  });
  const skel = skinned.length > 0 && skeletonRoot ? prepareSkeletonSync(rig, skeletonRoot) : null;
  const rightHand = skel ? skel.handR : rig.rightArm;

  const canePivot = new THREE.Group();
  canePivot.name = 'Prop_Cane';
  rightHand.add(canePivot);
  canePivot.updateMatrixWorld(true);

  for (const m of meshes) {
    const n = m.name || '';
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    m.castShadow = true;
    m.receiveShadow = true;

    // 1. Toggle modular base slots
    if (/^CQ_Hat/.test(n) && !useBasePanama) continue;
    if (/^CQ_Scarf/.test(n) && (!showScarf || isPoncho || isPollera || isTunic)) continue;
    if (/^CQ_(Lapel_|PocketSq_|Button_)/.test(n) && (isGuayabera || isPoncho || isPollera || isTunic)) continue;
    if (/^CQ_(Belt|BeltBuckle)/.test(n) && (isPoncho || isPollera || isTunic)) continue;
    if (/^CQ_(Belt|BeltBuckle)$/.test(n) && isSuit) continue; // the longer coat covers it
    if (/^CQ_(Vest|PocketFlap)/.test(n) && !isSuit) continue;
    if (/^CQ_(Tie|ShirtCollar)/.test(n) && !showTie) continue;
    if (/^CQ_PocketSq_/.test(n) && showTie) continue;
    if (n === 'CQ_Mustache' && !showMustache) continue;
    if (/^CQ_HairCap/.test(n) && (look.hatStyle === 'hood' || look.hatStyle === 'beanie' || skinId === 'diablo_huma' || skinId === 'ciclista_rosa')) continue;

    // 2. Assign PBR material
    if (/^CQ_(Head|Neck|Ear_|Nose|Hand_|Thumb_|Eyelid_)/.test(n)) m.material = mats.skin;
    else if (/^CQ_Cheek_/.test(n)) m.material = mats.blush;
    else if (n === 'CQ_Tie') m.material = mats.tie;
    else if (n === 'CQ_VestButton' || (/^CQ_Button_/.test(n) && showTie)) m.material = mats.horn;
    else if (n === 'CQ_ShirtCollar') m.material = mats.shirt;
    else if (/^CQ_(HairCap|Sideburn_|Brow_|Mustache)/.test(n)) m.material = mats.hair;
    else if (/^CQ_(EyeWhite_|EyeSpark_)/.test(n)) m.material = mats.eyeWhite;
    else if (/^CQ_EyeIris_/.test(n)) m.material = mats.eyeDark;
    else if (n === 'CQ_Smile') m.material = mats.mouth;
    else if (n === 'CQ_HatBody') m.material = mats.hat;
    else if (n === 'CQ_HatBand') m.material = mats.hatBand;
    else if (/^CQ_(Torso_Blazer|Shoulder_|Sleeve_)/.test(n)) {
      m.material = isPollera ? mats.shirt : isTunic ? mats.skin : mats.coat;
    } else if (/^CQ_Lapel_/.test(n)) m.material = mats.coatDark;
    else if (/^CQ_(ShirtInset|Cuff_)/.test(n)) m.material = mats.shirt;
    else if (/^CQ_Scarf/.test(n)) m.material = mats.accent;
    else if (/^CQ_(Button_|BeltBuckle|Cane_Tip|Cane_Collar|Cane_Handle)/.test(n)) m.material = mats.gold;
    else if (n === 'CQ_Cane_Shaft') m.material = mats.caneWood;
    else if (n === 'CQ_PocketSq_1') m.material = mats.yellow;
    else if (n === 'CQ_PocketSq_2') m.material = mats.blue;
    else if (n === 'CQ_PocketSq_3') m.material = mats.red;
    else if (/^CQ_(Leg_|Pelvis)/.test(n)) m.material = isPoncho ? mats.white : isPollera ? mats.skin : mats.pants;
    else if (/^CQ_(Shoe_|Belt)/.test(n)) m.material = isPoncho ? mats.white : mats.shoe;
    else if (/^CQ_Sole_/.test(n)) m.material = mats.sole;
    else m.material = mats.coat;

    // 3. Reparent into animated limb pivots (skinned limbs ride the skeleton instead)
    if ((m as THREE.SkinnedMesh).isSkinnedMesh) {
      m.frustumCulled = false;
      rig.bodyPivot.attach(m);
    } else if (/^CQ_(Head|Ear_|Nose|Eye|Brow_|Smile|HairCap|Sideburn_|Hat|Mustache|Cheek_)/.test(n)) {
      rig.headGroup.attach(m);
    } else if (/^CQ_(Shoulder_L|Sleeve_L|Cuff_L|Hand_L|Thumb_L)/.test(n)) {
      rig.leftArm.attach(m);
    } else if (/^CQ_(Shoulder_R|Sleeve_R|Cuff_R|Hand_R|Thumb_R)/.test(n)) {
      rig.rightArm.attach(m);
    } else if (/^CQ_Cane_/.test(n)) {
      canePivot.attach(m);
    } else if (/^CQ_(Leg_L|Shoe_L|Sole_L)/.test(n)) {
      rig.leftLeg.attach(m);
    } else if (/^CQ_(Leg_R|Shoe_R|Sole_R)/.test(n)) {
      rig.rightLeg.attach(m);
    } else {
      rig.bodyPivot.attach(m);
    }
  }

  if (skel && skeletonRoot) {
    rig.bodyPivot.attach(skeletonRoot);
    rig.root.userData.skeletonSync = skel;
    registerSkeleton(rig);
  }

  // 5. Mount modular Pack 1 hats & hairstyles onto headGroup. They were sized for a head
  //    whose top sat 0.37 above the pivot; scale them to this head and lift them onto it.
  const hairCap = clone.getObjectByName('CQ_HairCap');
  const headTop = hairCap ? new THREE.Box3().setFromObject(hairCap).max.y - rig.headGroup.position.y : 0.37;
  const dressScale = 0.86;
  const headDress = new THREE.Group();
  headDress.name = 'HeadDress';
  headDress.scale.setScalar(dressScale);
  headDress.position.y = headTop - 0.37 * dressScale;
  rig.headGroup.add(headDress);

  // 4. Mount modular Pack 1 outfits onto bodyPivot
  if (isPoncho) {
    attachPackPiece(outfitsRoot, 'OUT_Poncho', rig.bodyPivot, mats, s, [0, 0.74, 0]);
    attachPackPiece(outfitsRoot, 'HAIR_OtavaloBraid', headDress, mats, s, [0, -0.05, -0.17]);
  } else if (isPollera) {
    attachPackPiece(outfitsRoot, 'OUT_Pollera', rig.bodyPivot, mats, s, [0, 0.34, 0]);
    attachPackPiece(outfitsRoot, 'HAIR_Braids', headDress, mats, s, [0, -0.10, 0.02]);
  } else if (isTunic) {
    attachPackPiece(outfitsRoot, 'OUT_Tunic', rig.bodyPivot, mats, s, [0, 0.66, 0]);
  }

  if (look.hasSash) {
    attachPackPiece(outfitsRoot, 'OUT_Sash', rig.bodyPivot, mats, s, [0, 0.86, 0]);
  }
  if (role === 'enemy' && (look.hatStyle === 'police_cap' || look.hatStyle === 'military_cap')) {
    attachPackPiece(outfitsRoot, 'OUT_Vest', rig.bodyPivot, mats, s, [0, 0.90, 0]);
  }

  // 5. Hats & hairstyles (onto headDress, see above)
  const hs = look.hatStyle;
  if (hs === 'bicorne') {
    attachPackPiece(outfitsRoot, 'HAT_Bicorne', headDress, mats, s, [0, 0.28, -0.01]);
  } else if (hs === 'sombrero_alfaro') {
    attachPackPiece(outfitsRoot, 'HAT_SombreroAlfaro', headDress, mats, s, [0, 0.25, -0.01], [-0.08, 0, 0]);
  } else if (hs === 'military_cap') {
    attachPackPiece(outfitsRoot, 'HAT_MilitaryCap', headDress, mats, s, [0, 0.28, 0.04]);
  } else if (hs === 'police_cap') {
    attachPackPiece(outfitsRoot, 'HAT_PoliceCap', headDress, mats, s, [0, 0.28, 0.04]);
  } else if (hs === 'andino') {
    attachPackPiece(outfitsRoot, 'HAT_Andino', headDress, mats, s, [0, 0.28, -0.01]);
  } else if (hs === 'cap' && skinId !== 'ciclista_rosa') {
    attachPackPiece(outfitsRoot, 'HAT_Cap', headDress, mats, s, [0, 0.26, 0.05]);
  } else if (hs === 'beanie') {
    attachPackPiece(outfitsRoot, 'HAT_Beanie', headDress, mats, s, [0, 0.24, -0.01]);
  } else if (hs === 'feather_band') {
    attachPackPiece(outfitsRoot, 'HAT_FeatherBand', headDress, mats, s, [0, 0.28, -0.02]);
  } else if (hs === 'hood') {
    attachPackPiece(outfitsRoot, 'HAT_Hood', headDress, mats, s, [0, 0.06, -0.04]);
  } else if (hs === 'banker_hair') {
    attachPackPiece(outfitsRoot, 'HAIR_Banker', headDress, mats, s, [0, 0.24, -0.01]);
  } else if (hs === 'sabatina_hair') {
    attachPackPiece(outfitsRoot, 'HAIR_Sabatina', headDress, mats, s, [0, 0.23, 0.02]);
  }

  if (look.hairStyle === 'braids' && !isPollera) {
    attachPackPiece(outfitsRoot, 'HAIR_Braids', headDress, mats, s, [0, -0.10, 0.02]);
  } else if (look.hairStyle === 'long') {
    attachPackPiece(outfitsRoot, 'HAIR_Long', headDress, mats, s, [0, 0.02, -0.08]);
  }

  // Dedicated Spline GLB accessories from pack_skins_extra.glb for the 4 iconic bonus skins
  if (skinId === 'diablo_huma') {
    attachPackPiece(extraSkinsRoot, 'SKIN_DiabloHuma', headDress, mats, s, [0, 0.03, 0]);
  } else if (skinId === 'ciclista_rosa') {
    attachPackPiece(extraSkinsRoot, 'SKIN_CiclistaHelmet', headDress, mats, s, [0, 0.16, 0.02]);
  } else if (skinId === 'cientifico_galapagos') {
    attachPackPiece(extraSkinsRoot, 'SKIN_CientificoPack', rig.bodyPivot, mats, s, [0, 0.86, -0.22]);
  } else if (skinId === 'futbolista_2001') {
    attachPackPiece(extraSkinsRoot, 'SKIN_FutbolistaTrim', rig.bodyPivot, mats, s, [0, 0.96, 0]);
  }

  // 6. Contextual hand props (rightArm pivot at +0.26, 1.26, 0; hand at local +0.26, -0.48, 0.03)
  if (role === 'enemy' && look.hatStyle === 'police_cap') {
    attachPackPiece(outfitsRoot, 'PROP_Baton', rightHand, mats, s, inHand([0.26, -0.62, 0.14]), [1.1, 0, 0]);
  } else if (role === 'enemy' && look.hatStyle === 'banker_hair') {
    attachPackPiece(outfitsRoot, 'PROP_Briefcase', rightHand, mats, s, inHand([0.29, -0.72, 0.04]));
  } else if (role === 'informant') {
    attachPackPiece(outfitsRoot, 'PROP_Mic', rightHand, mats, s, inHand([0.25, -0.52, 0.10]), [0.55, 0, 0]);
  }

  rig.root.userData._hasCane = showCane;
  canePivot.visible = showCane && rig.root.userData._caneAllowed !== false;
  rig.root.userData.caneGroup = canePivot;
  rig.baseMaterials = mats.flashList;

  if (prevParent) {
    prevParent.add(rig.bodyPivot);
  }
}

// ---------------------------------------------------------------------------
// Skeleton sync: limb pivots (animation controls) → bones (what deforms the mesh)
// ---------------------------------------------------------------------------

interface BoneDrive {
  bone: THREE.Bone;
  /** Rest orientation relative to bodyPivot. */
  restBody: THREE.Quaternion;
  /** bodyPivot-space orientation of the parent when it is not a driven bone. */
  parentRestBody: THREE.Quaternion | null;
  parentIndex: number;
  kind: 'still' | 'arm' | 'forearm' | 'leg' | 'shin' | 'foot';
  side: 'L' | 'R' | '';
}

interface SkeletonSync {
  drives: BoneDrive[];
  /** Follows the right forearm inside rightArm space, for the cane and hand props. */
  handR: THREE.Group;
  elbowR: THREE.Vector3;
  posed: THREE.Quaternion[];
  rest: Record<string, THREE.Vector3>;
}

const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qC = new THREE.Quaternion();
const _xAxis = new THREE.Vector3(1, 0, 0);
const _v = new THREE.Vector3();

const BONE_KINDS: Record<string, BoneDrive['kind']> = {
  upperarm: 'arm',
  forearm: 'forearm',
  hand: 'forearm',
  thigh: 'leg',
  shin: 'shin',
  foot: 'foot',
};

/** Must run while bodyPivot has no rotation (mount time). */
function prepareSkeletonSync(rig: AnimatedCharacterRig, skeletonRoot: THREE.Object3D): SkeletonSync {
  rig.bodyPivot.updateWorldMatrix(true, true);
  skeletonRoot.updateWorldMatrix(true, true);
  const bodyInv = rig.bodyPivot.getWorldQuaternion(new THREE.Quaternion()).invert();
  const toBody = (o: THREE.Object3D) => bodyInv.clone().multiply(o.getWorldQuaternion(new THREE.Quaternion()));

  const bones: THREE.Bone[] = [];
  skeletonRoot.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones.push(o as THREE.Bone);
  });
  const drives: BoneDrive[] = bones.map((bone) => {
    // GLTFLoader strips the "." from Blender names: "upperarm.L" → "upperarmL"
    const m = /^(\w+?)([LR])?$/.exec(bone.name) ?? [];
    const base = m[1] ?? bone.name;
    const side = (m[2] as 'L' | 'R' | undefined) ?? '';
    const parentIndex = bones.indexOf(bone.parent as THREE.Bone);
    return {
      bone,
      restBody: toBody(bone),
      parentRestBody: parentIndex < 0 && bone.parent ? toBody(bone.parent) : null,
      parentIndex,
      kind: side ? (BONE_KINDS[base] ?? 'still') : 'still',
      side,
    };
  });

  const handR = new THREE.Group();
  handR.name = 'HandFollowR';
  rig.rightArm.add(handR);
  const forearmR = bones.find((b) => b.name === 'forearmR');
  const elbowR = new THREE.Vector3();
  if (forearmR) {
    rig.rightArm.updateWorldMatrix(true, false);
    rig.rightArm.worldToLocal(forearmR.getWorldPosition(elbowR));
  }
  const rest: Record<string, THREE.Vector3> = {};
  for (const bone of bones) rest[bone.name] = rig.bodyPivot.worldToLocal(bone.getWorldPosition(new THREE.Vector3()));
  return { drives, handR, elbowR, posed: drives.map(() => new THREE.Quaternion()), rest };
}

/** Natural elbow/knee bend derived from how far the limb swings (radians). */
function elbowBend(arm: THREE.Object3D): number {
  const ride = arm.userData.rideBend as number | undefined;
  if (ride !== undefined) return ride;
  const x = arm.rotation.x;
  return Math.min(1.3, 0.16 + Math.max(0, -x) * 0.36 + Math.max(0, x) * 0.12 + Math.abs(arm.rotation.z) * 0.15);
}
function kneeBend(leg: THREE.Object3D): number {
  const ride = leg.userData.rideBend as number | undefined;
  if (ride !== undefined) return ride;
  const x = leg.rotation.x;
  const extra = (leg.userData.kneeExtra as number | undefined) ?? 0;
  return Math.min(1.5, 0.06 + extra + Math.max(0, -x) * 0.95 + Math.max(0, x) * 0.3);
}

function syncSkeleton(rig: AnimatedCharacterRig, sk: SkeletonSync): void {
  const { drives, posed } = sk;
  const limb = (side: string, arm: boolean) =>
    arm ? (side === 'L' ? rig.leftArm : rig.rightArm) : side === 'L' ? rig.leftLeg : rig.rightLeg;

  for (let i = 0; i < drives.length; i++) {
    const d = drives[i];
    // Body-space pose delta for this bone
    switch (d.kind) {
      case 'arm':
        _qA.copy(limb(d.side, true).quaternion);
        break;
      case 'forearm':
        _qA.copy(limb(d.side, true).quaternion).multiply(_qB.setFromAxisAngle(_xAxis, -elbowBend(limb(d.side, true))));
        break;
      case 'leg':
        _qA.copy(limb(d.side, false).quaternion);
        break;
      case 'shin':
      case 'foot': {
        const leg = limb(d.side, false);
        const k = kneeBend(leg);
        _qA.copy(leg.quaternion).multiply(_qB.setFromAxisAngle(_xAxis, k));
        if (d.kind === 'foot') {
          const ride = leg.userData.rideFoot as THREE.Quaternion | undefined;
          if (ride) _qA.copy(ride);
          else _qA.multiply(_qB.setFromAxisAngle(_xAxis, -k * 0.75));
        }
        break;
      }
      default:
        _qA.identity();
    }
    // posed (bodyPivot space) = delta * rest;   local = parentPosed⁻¹ * posed
    posed[i].copy(_qA).multiply(d.restBody);
    const parent = d.parentIndex >= 0 ? posed[d.parentIndex] : d.parentRestBody;
    if (parent) d.bone.quaternion.copy(_qC.copy(parent).invert().multiply(posed[i]));
    else d.bone.quaternion.copy(posed[i]);
  }

  // Hand props follow the right forearm: rotate about the elbow inside rightArm space
  const e = elbowBend(rig.rightArm);
  sk.handR.quaternion.setFromAxisAngle(_xAxis, -e);
  _v.copy(sk.elbowR).applyQuaternion(sk.handR.quaternion);
  sk.handR.position.copy(sk.elbowR).sub(_v);
}

const skeletonRigs = new Map<AnimatedCharacterRig, number>();

function registerSkeleton(rig: AnimatedCharacterRig): void {
  skeletonRigs.set(rig, 0);
}

/**
 * Copies every live character's limb pose onto its skeleton. Call once per frame
 * right before rendering, after all gameplay code has posed the rigs.
 */
export function syncCharacterSkeletons(): void {
  for (const [rig, detachedFrames] of skeletonRigs) {
    const sk = rig.root.userData.skeletonSync as SkeletonSync | undefined;
    if (!sk) {
      skeletonRigs.delete(rig);
      continue;
    }
    if (!rig.root.parent) {
      // Forget rigs that stay out of the scene (discarded actors); ~10 s at 60 fps
      if (detachedFrames > 600) skeletonRigs.delete(rig);
      else skeletonRigs.set(rig, detachedFrames + 1);
      continue;
    }
    if (detachedFrames) skeletonRigs.set(rig, 0);
    syncSkeleton(rig, sk);
  }
}

// Dev-only handle so headless checks can pose a frozen frame and re-sync the bones.
if (import.meta.env.DEV) {
  (globalThis as { __syncCharacterSkeletons?: () => void }).__syncCharacterSkeletons = syncCharacterSkeletons;
}

export function setRigCaneVisible(rig: AnimatedCharacterRig, allowed: boolean): void {
  rig.root.userData._caneAllowed = allowed;
  const cane = rig.root.userData.caneGroup as THREE.Object3D | undefined;
  if (cane) cane.visible = allowed && Boolean(rig.root.userData._hasCane);
}

export function attachChullaGlbAsync(
  rig: AnimatedCharacterRig,
  look: CharacterLook,
  skinId: string | undefined,
  fabricBump: THREE.CanvasTexture | null,
  skinBump: THREE.CanvasTexture | null,
  role: CharacterRole = 'hero',
): void {
  if (cachedAssets) {
    mountGlbOntoRig(cachedAssets, rig, look, role, skinId, fabricBump, skinBump);
    return;
  }
  const token = Symbol('glbMount');
  rig.root.userData._glbToken = token;
  void loadAssets().then((assets) => {
    if (!assets) return;
    if (rig.root.userData._glbToken !== token) return;
    if (!rig.root.parent) return;
    mountGlbOntoRig(assets, rig, look, role, skinId, fabricBump, skinBump);
  });
}
