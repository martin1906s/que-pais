import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { VenueTheme } from '../types';
import {
  createColonialStuccoTextures,
  createRoseWindowTexture,
  createTerracottaRoofTextures,
  createWoodTextures,
} from './textures';

type PackId = 'sierra' | 'costa_nat' | 'urban_mem';

const SIERRA_URL = new URL('../../assets/models/pack_landmarks_sierra.glb', import.meta.url).href;
const COSTA_NAT_URL = new URL('../../assets/models/pack_landmarks_costa_nat.glb', import.meta.url).href;
const URBAN_MEM_URL = new URL('../../assets/models/pack_landmarks_urban_mem.glb', import.meta.url).href;

interface LandmarkSpec {
  pack: PackId;
  nodeName: string;
  /** Target real-world width (meters) or height if targetHeight is given */
  targetWidth?: number;
  targetHeight?: number;
  /** World center X and Z of the landmark footprint (strictly behind z = -8) */
  x: number;
  z: number;
  rotY?: number;
  /** Hide existing procedural backdrop meshes with z < hideBackdropZ */
  hideBackdropZ?: number;
}

const VENUE_LANDMARKS: Partial<Record<VenueTheme, LandmarkSpec>> = {
  carondelet: {
    pack: 'sierra',
    nodeName: 'LM_Carondelet',
    targetWidth: 40,
    x: 0,
    z: -13.2,
    hideBackdropZ: -6.2,
  },
  gradas_garcia_moreno: {
    pack: 'sierra',
    nodeName: 'LM_Carondelet',
    targetWidth: 40,
    x: 0,
    z: -13.2,
    hideBackdropZ: -6.2,
  },
  taller_guayasamin_1950: {
    pack: 'sierra',
    nodeName: 'LM_Basilica',
    targetHeight: 28,
    x: 0,
    z: -24.5,
  },
  basilica_quito: {
    pack: 'sierra',
    nodeName: 'LM_Basilica',
    targetHeight: 29,
    x: 0,
    z: -16.5,
    hideBackdropZ: -7.2,
  },
  catedral_cuenca: {
    pack: 'sierra',
    nodeName: 'LM_CatedralCuenca',
    targetWidth: 28,
    x: 0,
    z: -15.5,
    hideBackdropZ: -7.2,
  },
  panecillo_quito: {
    pack: 'sierra',
    nodeName: 'LM_Panecillo',
    targetHeight: 24,
    x: 0,
    z: -14.5,
    hideBackdropZ: -7.2,
  },
  mitad_del_mundo: {
    pack: 'sierra',
    nodeName: 'LM_MitadMundo',
    targetHeight: 23,
    x: 0,
    z: -14.5,
    hideBackdropZ: -7.2,
  },
  chimbacalle_tren: {
    pack: 'sierra',
    nodeName: 'LM_TrenChimbacalle',
    targetWidth: 24,
    x: 0,
    z: -13.5,
    hideBackdropZ: -7.2,
  },
  arbolito_paro: {
    pack: 'sierra',
    nodeName: 'LM_AgoraArbolito',
    targetWidth: 24,
    x: 0,
    z: -16.0,
    hideBackdropZ: -7.2,
  },
  // Pack 3 — Costa, Galápagos, Nature & Sports
  las_penas_guayaquil: {
    pack: 'costa_nat',
    nodeName: 'LM_LasPenas',
    targetWidth: 36,
    x: 0,
    z: -14.5,
    hideBackdropZ: -7.2,
  },
  galapagos_tortugas: {
    pack: 'costa_nat',
    nodeName: 'LM_Galapagos',
    targetWidth: 30,
    x: 0,
    z: -14.5,
    hideBackdropZ: -7.2,
  },
  laguna_quilotoa: {
    pack: 'costa_nat',
    nodeName: 'LM_Quilotoa',
    targetWidth: 34,
    x: 0,
    z: -21.0,
    hideBackdropZ: -9.5,
  },
  casa_del_arbol_banos: {
    pack: 'costa_nat',
    nodeName: 'LM_CasaArbol',
    targetHeight: 22,
    x: 2,
    z: -14.5,
    hideBackdropZ: -7.2,
  },
  estadio_atahualpa_2001: {
    pack: 'costa_nat',
    nodeName: 'LM_EstadioAtahualpa',
    targetWidth: 44,
    x: 0,
    z: -25.0,
    // Keep pitch goalposts, stands & animated 240-fan crowd; add floodlight towers behind stands
  },
  lago_agrio: {
    pack: 'costa_nat',
    nodeName: 'LM_LagoAgrio',
    targetHeight: 22,
    x: 0,
    z: -14.5,
    hideBackdropZ: -7.2,
  },
  cruces_guayaquil_1922: {
    pack: 'costa_nat',
    nodeName: 'LM_Malecon',
    targetWidth: 28,
    x: 0,
    z: -15.5,
    hideBackdropZ: -8.2,
  },
  malecon_abdala: {
    pack: 'costa_nat',
    nodeName: 'LM_Malecon',
    targetWidth: 28,
    x: 0,
    z: -15.5,
    hideBackdropZ: -8.2,
  },
  atlanta_1996: {
    pack: 'costa_nat',
    nodeName: 'LM_ArcoMeta',
    targetWidth: 26,
    x: 0,
    z: -16.5,
  },
  giro_carapaz_2019: {
    pack: 'costa_nat',
    nodeName: 'LM_ArcoMeta',
    targetWidth: 26,
    x: 0,
    z: -16.5,
  },
  // Pack 4 — Urban, Modern & Memoria Cívica
  feriado_bancario: {
    pack: 'urban_mem',
    nodeName: 'LM_Banco',
    targetWidth: 28,
    x: 0,
    z: -15.0,
    hideBackdropZ: -7.2,
  },
  hospital_30s: {
    pack: 'urban_mem',
    nodeName: 'LM_Hospital',
    targetWidth: 30,
    x: 0,
    z: -15.0,
    hideBackdropZ: -7.2,
  },
  tc_television: {
    pack: 'urban_mem',
    nodeName: 'LM_SetTV',
    targetWidth: 26,
    x: 0,
    z: -13.5,
    hideBackdropZ: -7.2,
  },
  quitofest_bicentenario: {
    pack: 'urban_mem',
    nodeName: 'LM_EscenarioRock',
    targetWidth: 30,
    x: 0,
    z: -15.0,
    hideBackdropZ: -7.2,
  },
  laguna_yambo_avc: {
    pack: 'urban_mem',
    nodeName: 'LM_Memorial',
    targetHeight: 16,
    x: 0,
    z: -13.5,
    hideBackdropZ: -7.2,
  },
  mataje_frontera: {
    pack: 'urban_mem',
    nodeName: 'LM_Memorial',
    targetHeight: 16,
    x: 0,
    z: -13.5,
    hideBackdropZ: -7.2,
  },
  escuela_policia: {
    pack: 'urban_mem',
    nodeName: 'LM_Memorial',
    targetHeight: 16,
    x: 0,
    z: -13.5,
    hideBackdropZ: -7.2,
  },
  malvinas_guayaquil: {
    pack: 'urban_mem',
    nodeName: 'LM_CanchaBarrio',
    targetWidth: 24,
    x: 0,
    z: -14.0,
    hideBackdropZ: -7.2,
  },
};

function getPackUrl(pack: PackId): string | null {
  if (pack === 'sierra') return SIERRA_URL;
  if (pack === 'costa_nat') return COSTA_NAT_URL;
  if (pack === 'urban_mem') return URBAN_MEM_URL;
  return null;
}

const packCache = new Map<PackId, THREE.Object3D>();
const packPromises = new Map<PackId, Promise<THREE.Object3D | null>>();

function loadPack(pack: PackId): Promise<THREE.Object3D | null> {
  const hit = packCache.get(pack);
  if (hit) return Promise.resolve(hit);
  const url = getPackUrl(pack);
  if (!url) return Promise.resolve(null);
  let p = packPromises.get(pack);
  if (!p) {
    const loader = new GLTFLoader();
    p = new Promise((resolve) => {
      loader.load(
        url,
        (gltf) => {
          gltf.scene.updateMatrixWorld(true);
          packCache.set(pack, gltf.scene);
          resolve(gltf.scene);
        },
        undefined,
        (err) => {
          console.warn(`[glbLandmarks] Could not load pack ${pack}:`, err);
          resolve(null);
        },
      );
    });
    packPromises.set(pack, p);
  }
  return p;
}

let sharedMats: Record<string, THREE.MeshStandardMaterial> | null = null;

function getLandmarkMaterials(aniso: number): Record<string, THREE.MeshStandardMaterial> {
  if (sharedMats) return sharedMats;
  const stuccoTex = createColonialStuccoTextures('#ebe2ce', aniso);
  const roofTex = createTerracottaRoofTextures(aniso);
  const woodTex = createWoodTextures(aniso);
  const roseTex = createRoseWindowTexture();

  const flat = (color: number, roughness: number, metalness = 0.02, emissive = 0, emissiveIntensity = 0) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      ...(emissive ? { emissive, emissiveIntensity } : {}),
    });

  sharedMats = {
    Stucco: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: stuccoTex.map,
      bumpMap: stuccoTex.bumpMap,
      bumpScale: 0.04,
      roughness: 0.86,
      metalness: 0.02,
    }),
    Stone: flat(0xb9b2a3, 0.88, 0.03),
    Gothic: flat(0x888681, 0.90, 0.03),
    Marble: flat(0xede4dc, 0.58, 0.04),
    PinkMarble: flat(0xdcb7ae, 0.64, 0.04),
    Brick: flat(0xa34e38, 0.86, 0.02),
    Terracotta: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roofTex.map,
      bumpMap: roofTex.bumpMap,
      bumpScale: 0.05,
      roughness: 0.80,
      metalness: 0.02,
    }),
    Iron: flat(0x20242c, 0.36, 0.80),
    Wood: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: woodTex.map,
      bumpMap: woodTex.bumpMap,
      bumpScale: 0.03,
      roughness: 0.70,
      metalness: 0.02,
    }),
    Glass: flat(0x1b2c40, 0.12, 0.28),
    Stained: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roseTex,
      roughness: 0.25,
      metalness: 0.1,
      emissive: 0xd97706,
      emissiveIntensity: 0.25,
    }),
    Gold: flat(0xdfa822, 0.24, 0.88),
    Aluminum: flat(0xd2d9e2, 0.26, 0.86),
    DomeBlue: flat(0x2b84c8, 0.18, 0.14),
    Concrete: flat(0xc7c3ba, 0.88, 0.02),
    White: flat(0xf2f1ec, 0.78, 0.02),
    Red: flat(0xb91c1c, 0.60, 0.04),
    Blue: flat(0x1d4ed8, 0.60, 0.04),
    Yellow: flat(0xeab308, 0.52, 0.06, 0xfacc15, 0.18),
    Foliage: flat(0x2f6f3e, 0.82, 0.02),
    Water: flat(0x0ea5a4, 0.16, 0.12),
    Shell: flat(0x4b5548, 0.86, 0.02),
    Rock: flat(0x3f434a, 0.92, 0.03),
    Orange: flat(0xea580c, 0.62, 0.03),
    Teal: flat(0x0d9488, 0.60, 0.03),
    Pink: flat(0xdb2777, 0.60, 0.03),
    Flame: flat(0xffb703, 0.15, 0.0, 0xff9f1c, 2.2),
  };
  return sharedMats;
}

function resolveMaterial(meshName: string, mats: Record<string, THREE.MeshStandardMaterial>): THREE.MeshStandardMaterial {
  for (const key of Object.keys(mats)) {
    if (meshName.includes(`_${key}`)) return mats[key];
  }
  return mats.Stone;
}

function hideProceduralBackdrop(venueGroup: THREE.Group, maxZ: number, skip: THREE.Object3D): void {
  const box = new THREE.Box3();
  const center = new THREE.Vector3();
  for (const child of venueGroup.children) {
    if (child === skip) continue;
    if (child.userData?.keepWithGlb || child.userData?.isSignboard) continue;
    if ((child as THREE.InstancedMesh).isInstancedMesh) continue;
    if ((child as THREE.Light).isLight) continue;
    box.setFromObject(child);
    if (box.isEmpty()) continue;
    box.getCenter(center);
    // Keep very distant mountain cones (z < -40) and floor-level water strips
    if (center.z < maxZ && center.z > -38 && center.y > 0.08) {
      child.visible = false;
    }
  }
}

function mountLandmark(
  packScene: THREE.Object3D,
  spec: LandmarkSpec,
  venueGroup: THREE.Group,
  aniso: number,
): void {
  const src = packScene.getObjectByName(spec.nodeName);
  if (!src) return;

  const clone = src.clone(true);
  clone.position.set(0, 0, 0);
  const holder = new THREE.Group();
  holder.name = `GLB_${spec.nodeName}`;
  holder.userData.keepWithGlb = true;
  const inner = new THREE.Group();
  inner.add(clone);
  holder.add(inner);
  holder.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(inner);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  let s = 0.1;
  if (spec.targetHeight && size.y > 0.001) s = spec.targetHeight / size.y;
  else if (spec.targetWidth && size.x > 0.001) s = spec.targetWidth / size.x;

  inner.scale.setScalar(s);
  inner.position.set(-center.x * s, -box.min.y * s, -center.z * s);

  const mats = getLandmarkMaterials(aniso);
  clone.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.material = resolveMaterial(m.name || spec.nodeName, mats);
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });

  const scaledHalfDepth = (size.z * s) * 0.5;
  // Guarantee EVERY GLB landmark's front edge stays strictly behind the playable plaza (z <= -8.8)
  // so domes/buildings like LM_AgoraArbolito (Oct 2019) never jut over the player or objectives!
  const maxAllowedFrontZ = spec.nodeName === 'LM_EstadioAtahualpa' ? -18.0 : -8.8;
  const safeZ = Math.min(spec.z, maxAllowedFrontZ - scaledHalfDepth);
  holder.position.set(spec.x, 0, safeZ);
  holder.rotation.y = spec.rotY ?? 0;

  if (spec.hideBackdropZ !== undefined) {
    hideProceduralBackdrop(venueGroup, spec.hideBackdropZ, holder);
  }
  venueGroup.add(holder);
}

let activeVenueToken = 0;

export function attachVenueLandmarkGlb(
  venue: VenueTheme,
  venueGroup: THREE.Group,
  aniso: number,
): void {
  const spec = VENUE_LANDMARKS[venue];
  if (!spec) return;
  const token = ++activeVenueToken;
  const hit = packCache.get(spec.pack);
  if (hit) {
    mountLandmark(hit, spec, venueGroup, aniso);
    return;
  }
  void loadPack(spec.pack).then((packScene) => {
    if (!packScene || token !== activeVenueToken) return;
    mountLandmark(packScene, spec, venueGroup, aniso);
  });
}
