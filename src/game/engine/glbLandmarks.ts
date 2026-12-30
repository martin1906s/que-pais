import { SWIM_DEPTH } from '../water';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadCachedGltf, markSharedAssets, markSharedMaterial } from './assetCache';
import type { VenueTheme } from '../types';
import {
  createColonialStuccoTextures,
  createPathSlabTextures,
  createRoseWindowTexture,
  createWoodTextures,
} from './textures';
import { getCobblePhotoTextures, getRoofPhotoTextures } from './photoTextures';
import {
  getBarkPbrTextures,
  getConcretePlasterPbrTextures,
  getFoliagePbrTextures,
  getRockPbrTextures,
  getTerrainPbrTextures,
  type ProceduralPbrSet,
} from './pbrProceduralTextures';

type PackId = 'sierra' | 'costa_nat' | 'urban_mem' | 'hd' | 'hd2' | 'hd3';

const SIERRA_URL = new URL('../../../assets/models/pack_landmarks_sierra.glb', import.meta.url).href;
const COSTA_NAT_URL = new URL('../../../assets/models/pack_landmarks_costa_nat.glb', import.meta.url).href;
const URBAN_MEM_URL = new URL('../../../assets/models/pack_landmarks_urban_mem.glb', import.meta.url).href;
/** Semi-realistic HD landmarks built in Spline (Carondelet, Panecillo, Mitad del Mundo, Las Peñas). */
const HD_URL = new URL('../../../assets/models/pack_landmarks_hd.glb', import.meta.url).href;
/** Batch A, enterable with furnished interiors (Basílica, Catedral de Cuenca, Quilotoa, Casa del Árbol). */
const HD2_URL = new URL('../../../assets/models/pack_landmarks_hd2.glb', import.meta.url).href;
/** Rebuilt with real interiors at real scale (Carondelet, Cerro Santa Ana / Las Peñas, Panecillo). */
const HD3_URL = new URL('../../../assets/models/pack_landmarks_hd3.glb', import.meta.url).href;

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
  /** Uniform scale (model units → meters). Overrides targetWidth/targetHeight. */
  scale?: number;
  /**
   * Walkable landmark: its front edge is placed at `frontZ` (the plaza's back edge), the front
   * ground is levelled with the plaza and the player can walk on it (stairs, terraces, hills).
   */
  walkable?: { frontZ: number };
  /** Backdrop (not walkable): put its front edge at this z instead of centring it on `z`. */
  backdropFrontZ?: number;
  /** Story backdrop only: the open world already shows this monument at its own venue. */
  storyOnly?: boolean;
}

const VENUE_LANDMARKS: Partial<Record<VenueTheme, LandmarkSpec>> = {
  carondelet: {
    pack: 'hd3',
    nodeName: 'LM_Carondelet',
    scale: 1,
    x: 0,
    z: -20,
    walkable: { frontZ: -7.7 },
    hideBackdropZ: -7.2,
  },
  gradas_garcia_moreno: {
    pack: 'hd3',
    nodeName: 'LM_Carondelet',
    scale: 1,
    x: 0,
    z: -20,
    walkable: { frontZ: -7.7 },
    hideBackdropZ: -7.2,
  },
  taller_guayasamin_1950: {
    // The house faces the Basílica: the same real-scale HD model as basilica_quito, across the street.
    pack: 'hd2',
    nodeName: 'LM_Basilica',
    scale: 1,
    x: 0,
    z: -40,
    backdropFrontZ: -40,
    storyOnly: true,
    hideBackdropZ: -10,
  },
  basilica_quito: {
    pack: 'hd2',
    nodeName: 'LM_Basilica',
    scale: 1,
    x: 0,
    z: -20,
    walkable: { frontZ: -7.7 },
    hideBackdropZ: -7.2,
  },
  catedral_cuenca: {
    pack: 'hd2',
    nodeName: 'LM_CatedralCuenca',
    scale: 1,
    x: 0,
    z: -20,
    walkable: { frontZ: -7.7 },
    hideBackdropZ: -7.2,
  },
  panecillo_quito: {
    pack: 'hd3',
    nodeName: 'LM_Panecillo',
    scale: 1,
    x: 0,
    z: -20,
    walkable: { frontZ: -7.7 },
    hideBackdropZ: -7.2,
  },
  mitad_del_mundo: {
    pack: 'hd',
    nodeName: 'LM_MitadMundo',
    scale: 1,
    x: 0,
    z: -20,
    walkable: { frontZ: -7.7 },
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
    pack: 'hd3',
    nodeName: 'LM_LasPenas',
    // Cerro Santa Ana at real scale: 60 m hill, 360-step stairway, 18.75 m lighthouse.
    scale: 1,
    x: 0,
    z: -20,
    walkable: { frontZ: -7.7 },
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
    pack: 'hd2',
    nodeName: 'LM_Quilotoa',
    scale: 1,
    x: 0,
    z: -20,
    walkable: { frontZ: -7.7 },
    hideBackdropZ: -7.2,
  },
  casa_del_arbol_banos: {
    pack: 'hd2',
    nodeName: 'LM_CasaArbol',
    scale: 1,
    x: 0,
    z: -20,
    walkable: { frontZ: -7.7 },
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
  if (pack === 'hd') return HD_URL;
  if (pack === 'hd2') return HD2_URL;
  if (pack === 'hd3') return HD3_URL;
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
    p = loadCachedGltf(url)
      .then((gltf) => {
        gltf.scene.updateMatrixWorld(true);
        markSharedAssets(gltf.scene);
        packCache.set(pack, gltf.scene);
        return gltf.scene;
      })
      .catch((err) => {
        console.warn(`[glbLandmarks] Could not load pack ${pack}:`, err);
        return null;
      });
    packPromises.set(pack, p);
  }
  return p;
}

let sharedMats: Record<string, THREE.MeshStandardMaterial> | null = null;

function getLandmarkMaterials(aniso: number): Record<string, THREE.MeshStandardMaterial> {
  if (sharedMats) return sharedMats;
  const stuccoTex = createColonialStuccoTextures('#ebe2ce', aniso);
  const slabTex = createPathSlabTextures(aniso);
  const roofTex = getRoofPhotoTextures(aniso);
  const cobbleTex = getCobblePhotoTextures(aniso);
  const woodTex = createWoodTextures(aniso);
  const roseTex = createRoseWindowTexture();
  const rockPbr = getRockPbrTextures();
  const plasterPbr = getConcretePlasterPbrTextures();
  const foliagePbr = getFoliagePbrTextures();
  const terrainPbr = getTerrainPbrTextures();
  const barkPbr = getBarkPbrTextures();
  for (const tex of [stuccoTex.map, stuccoTex.bumpMap, woodTex.map, woodTex.bumpMap]) tex.repeat.set(1, 1);

  const flat = (color: number, roughness: number, metalness = 0.02, emissive = 0, emissiveIntensity = 0) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      ...(emissive ? { emissive, emissiveIntensity } : {}),
    });

  const pbrMat = (
    color: number,
    roughness: number,
    metalness: number,
    pbr: ProceduralPbrSet | null,
    normalScale = 0.9,
    uvMeters = 2.0,
    vertexColors = false,
  ) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      vertexColors,
      ...(pbr
        ? {
            normalMap: pbr.normalMap,
            normalScale: new THREE.Vector2(normalScale, normalScale),
            roughnessMap: pbr.roughnessMap,
          }
        : {}),
      userData: { uvMeters },
    });

  const compensated = (hex: number, [r, g, b]: readonly [number, number, number]) => {
    const c = new THREE.Color(hex);
    return c.setRGB(c.r / r, c.g / g, c.b / b);
  };
  const slabAverage = [0.456, 0.407, 0.323] as const;
  const cobbleAverage = [0.194, 0.173, 0.126] as const;
  const slab = (hex: number, roughness: number, vertexColors = false) =>
    new THREE.MeshStandardMaterial({
      color: compensated(hex, slabAverage),
      map: slabTex.map,
      ...(rockPbr
        ? {
            normalMap: rockPbr.normalMap,
            normalScale: new THREE.Vector2(0.85, 0.85),
            roughnessMap: rockPbr.roughnessMap,
          }
        : {}),
      roughness,
      metalness: 0.03,
      vertexColors,
      userData: { uvMeters: 1.5 },
    });

  sharedMats = {
    Stucco: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: stuccoTex.map,
      ...(plasterPbr
        ? {
            normalMap: plasterPbr.normalMap,
            normalScale: new THREE.Vector2(0.8, 0.8),
            roughnessMap: plasterPbr.roughnessMap,
          }
        : {}),
      roughness: 0.86,
      metalness: 0.02,
      vertexColors: true,
      userData: { uvMeters: 2.5 },
    }),
    Stone: slab(0xb9b2a3, 0.88, true),
    Gothic: pbrMat(0x888681, 0.90, 0.03, rockPbr, 1.15, 2.2),
    Marble: pbrMat(0xede4dc, 0.46, 0.05, plasterPbr, 0.45, 2.4),
    PinkMarble: pbrMat(0xdcb7ae, 0.52, 0.05, plasterPbr, 0.5, 2.4),
    Brick: pbrMat(0xa34e38, 0.86, 0.02, rockPbr, 1.05, 1.6),
    Terracotta: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roofTex.map,
      normalMap: roofTex.normalMap,
      normalScale: new THREE.Vector2(1, 1),
      roughness: 0.80,
      metalness: 0.02,
      vertexColors: true,
      userData: { uvMeters: 1.6 },
    }),
    Iron: flat(0x20242c, 0.36, 0.80),
    Wood: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: woodTex.map,
      ...(barkPbr
        ? {
            normalMap: barkPbr.normalMap,
            normalScale: new THREE.Vector2(0.85, 0.85),
            roughnessMap: barkPbr.roughnessMap,
          }
        : {}),
      roughness: 0.72,
      metalness: 0.02,
      userData: { uvMeters: 1.2 },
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
    DomeBlue: pbrMat(0x2b84c8, 0.24, 0.14, plasterPbr, 0.4, 2.0),
    Concrete: pbrMat(0xc7c3ba, 0.88, 0.02, plasterPbr, 0.85, 2.2),
    White: pbrMat(0xf2f1ec, 0.78, 0.02, plasterPbr, 0.55, 2.4),
    Red: pbrMat(0xb91c1c, 0.62, 0.04, plasterPbr, 0.5, 2.0),
    Blue: pbrMat(0x1d4ed8, 0.62, 0.04, plasterPbr, 0.5, 2.0),
    Yellow: flat(0xeab308, 0.52, 0.06, 0xfacc15, 0.18),
    Foliage: pbrMat(0x2f6f3e, 0.80, 0.02, foliagePbr, 0.95, 1.5),
    Water: flat(0x0ea5a4, 0.16, 0.12),
    Shell: pbrMat(0x4b5548, 0.86, 0.02, rockPbr, 0.8, 1.6),
    Rock: pbrMat(0x3f434a, 0.92, 0.03, rockPbr, 1.25, 2.0),
    Orange: pbrMat(0xea580c, 0.62, 0.03, plasterPbr, 0.5, 2.0),
    Teal: pbrMat(0x0d9488, 0.60, 0.03, plasterPbr, 0.5, 2.0),
    Pink: pbrMat(0xdb2777, 0.60, 0.03, plasterPbr, 0.5, 2.0),
    Flame: flat(0xffb703, 0.15, 0.0, 0xff9f1c, 2.2),
    Andesite: slab(0x8f8b83, 0.9),
    Brass: flat(0xb08d57, 0.38, 0.85),
    Grass: pbrMat(0x5d7a4d, 0.92, 0.0, terrainPbr, 0.9, 3.0),
    Sand: pbrMat(0x8f8169, 0.94, 0.0, terrainPbr, 0.75, 2.8),
    Rope: pbrMat(0x9a8058, 0.9, 0.0, barkPbr, 0.75, 0.8),
    Cobble: new THREE.MeshStandardMaterial({
      color: compensated(0xa9a39a, cobbleAverage),
      map: cobbleTex.map,
      normalMap: cobbleTex.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.9,
      metalness: 0.02,
      userData: { uvMeters: 1.2 },
    }),
  };
  for (const mat of Object.values(sharedMats)) {
    markSharedMaterial(mat);
  }
  return sharedMats;
}

export function preloadCoreLandmarks(): Promise<unknown> {
  return Promise.all([loadPack('hd3'), loadPack('hd2'), loadPack('hd')]);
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
  // Backdrop mountain cones are wide enough to pierce an enterable landmark's halls.
  skip.updateMatrixWorld(true);
  const landmark = new THREE.Box3().setFromObject(skip).expandByScalar(-0.5);
  for (const child of venueGroup.children) {
    if (child === skip) continue;
    if (child.userData?.keepWithGlb || child.userData?.isSignboard) continue;
    if ((child as THREE.InstancedMesh).isInstancedMesh) continue;
    if ((child as THREE.Light).isLight) continue;
    box.setFromObject(child);
    if (box.isEmpty()) continue;
    box.getCenter(center);
    // Keep very distant mountain cones (z < -40) and floor-level water strips
    const pierces = !landmark.isEmpty() && box.intersectsBox(landmark) && box.max.y > 2;
    if (center.z < maxZ && center.y > 0.08 && (center.z > -38 || pierces)) {
      child.visible = false;
    }
  }
}

/**
 * Bakes every mesh of a landmark into one mesh per shared material so an HD landmark
 * (hundreds of parts) renders in ~10-15 draw calls instead of one per part. Geometry and
 * materials are untouched, so detail is preserved. Results are cached per node name.
 */
const mergedCache = new Map<string, THREE.Group>();

function applyBoxUvs(geo: THREE.BufferGeometry, meters: number): void {
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const face = new THREE.Vector3();
  for (let t = 0; t < pos.count; t += 3) {
    a.fromBufferAttribute(pos, t);
    b.fromBufferAttribute(pos, t + 1);
    c.fromBufferAttribute(pos, t + 2);
    face.subVectors(c, b).cross(a.sub(b));
    const ax = Math.abs(face.x);
    const ay = Math.abs(face.y);
    const az = Math.abs(face.z);
    for (let i = t; i < t + 3; i++) {
      const x = pos.getX(i) / meters;
      const y = pos.getY(i) / meters;
      const z = pos.getZ(i) / meters;
      if (ay >= ax && ay >= az) {
        if (ax > az) uv.setXY(i, z, x);
        else uv.setXY(i, x, z);
      } else if (az >= ax) uv.setXY(i, x, y);
      else uv.setXY(i, z, y);
    }
  }
}

function toPlainGeometry(
  src: THREE.BufferGeometry,
  matrix: THREE.Matrix4,
  withUv: boolean,
  uvMeters?: number,
  reshape?: (x: number, y: number, z: number) => number,
): THREE.BufferGeometry {
  const pos = src.getAttribute('position');
  const nor = src.getAttribute('normal');
  const uv = src.getAttribute('uv');
  const n = pos.count;
  const out = new THREE.BufferGeometry();
  const p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    p[i * 3] = pos.getX(i);
    p[i * 3 + 1] = pos.getY(i);
    p[i * 3 + 2] = pos.getZ(i);
  }
  out.setAttribute('position', new THREE.BufferAttribute(p, 3));
  if (nor) {
    const q = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      q[i * 3] = nor.getX(i);
      q[i * 3 + 1] = nor.getY(i);
      q[i * 3 + 2] = nor.getZ(i);
    }
    out.setAttribute('normal', new THREE.BufferAttribute(q, 3));
  }
  if (withUv) {
    const u = new Float32Array(n * 2);
    if (uv) {
      for (let i = 0; i < n; i++) {
        u[i * 2] = uv.getX(i);
        u[i * 2 + 1] = uv.getY(i);
      }
    }
    out.setAttribute('uv', new THREE.BufferAttribute(u, 2));
  }
  const idx = src.getIndex();
  if (idx) {
    const a = n > 65535 ? new Uint32Array(idx.count) : new Uint16Array(idx.count);
    for (let i = 0; i < idx.count; i++) a[i] = idx.getX(i);
    out.setIndex(new THREE.BufferAttribute(a, 1));
  } else {
    out.setIndex(Array.from({ length: n }, (_, i) => i));
  }
  out.applyMatrix4(matrix);
  if (reshape) {
    const v = out.getAttribute('position');
    for (let i = 0; i < n; i++) v.setY(i, reshape(v.getX(i), v.getY(i), v.getZ(i)));
  }
  if (!nor) out.computeVertexNormals();
  if (!withUv || !uvMeters) return out;
  const flatGeo = out.toNonIndexed();
  out.dispose();
  applyBoxUvs(flatGeo, uvMeters);
  return flatGeo;
}

function applyTint(geo: THREE.BufferGeometry, seed: number): void {
  const noise = Math.sin((seed + 1) * 12.9898) * 43758.5453;
  const tint = 0.96 + (noise - Math.floor(noise)) * 0.08;
  const count = geo.getAttribute('position').count;
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).fill(tint), 3));
}

type Reshape = (mesh: string, x: number, y: number, z: number) => number;

/**
 * The Quilotoa entry stair as modelled: [depth behind the front edge, step top height]. Every step is
 * a 4 m tall box, so tops and bottoms of one step share the same entry.
 */
const TRAIL_PROFILE = [
  [0.54, 6.12], [6.62, 8.02], [7.9, 9.11], [8.86, 10.06], [10.14, 11.5], [11.42, 13.08], [12.06, 13.92],
  [27.1, 33.66], [27.74, 34.45], [28.38, 34.89], [29.02, 35.27], [29.66, 35.58], [30.62, 35.93], [35.74, 37.53],
] as const;
const TRAIL_STEP_HEIGHT = 4;
const TRAIL_END_DEPTH = 36.1;
const TRAIL_RIM_Y = 36.02;

function piecewise(value: number, from: 0 | 1, to: 0 | 1): number {
  let i = 1;
  while (i < TRAIL_PROFILE.length - 1 && value > TRAIL_PROFILE[i][from]) i++;
  const a = TRAIL_PROFILE[i - 1];
  const b = TRAIL_PROFILE[i];
  const t = Math.max(0, Math.min(1, (value - a[from]) / (b[from] - a[from])));
  return a[to] + (b[to] - a[to]) * t;
}

/**
 * The crater trail is partly buried by the flank, starts above the ground and is too steep to walk:
 * relevel the entry climb into an even 43° stair from the plaza to the rim, cut the flank just
 * below the trail and close the floating outer edge.
 */
function quilotoaReshape(root: THREE.Object3D): Reshape {
  const box = new THREE.Box3().setFromObject(root);
  const front = box.max.z;
  const radius = Math.min(box.max.x, box.max.z);
  const ground = 2.12;
  const first = TRAIL_PROFILE[0][0];
  const last = TRAIL_PROFILE[TRAIL_PROFILE.length - 1][0];
  const releveled = (modelDepth: number): number =>
    ground + 0.15 + ((TRAIL_RIM_Y - ground - 0.15) * (modelDepth - first)) / (last - first);
  const onClimb = (x: number, y: number, depth: number): boolean =>
    Math.abs(x) < 3 && depth < TRAIL_END_DEPTH && !(depth > 35.9 && Math.abs(y - TRAIL_RIM_Y) < 0.2);
  const easeStep = (x: number, y: number, z: number): number => {
    const depth = Math.max(0, front - z);
    if (!onClimb(x, y, depth)) return y;
    const isTop = y > piecewise(depth, 0, 1) - TRAIL_STEP_HEIGHT / 2;
    const top = releveled(piecewise(isTop ? y : y + TRAIL_STEP_HEIGHT, 1, 0));
    return isTop ? top : Math.max(ground, top - TRAIL_STEP_HEIGHT);
  };
  const easeTrim = (x: number, y: number, z: number): number => {
    const depth = Math.max(0, front - z);
    if (!onClimb(x, y, depth)) return y;
    return Math.max(ground, y - piecewise(depth, 0, 1) + releveled(depth));
  };
  const bucket = 3;
  const tops = new Map<string, THREE.Vector3[]>();
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const normal = new THREE.Vector3();
  const edge = new THREE.Vector3();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.name.includes('Andesite_Trail')) return;
    const pos = mesh.geometry.getAttribute('position');
    const idx = mesh.geometry.getIndex();
    const count = idx ? idx.count : pos.count;
    for (let t = 0; t < count; t += 3) {
      for (let i = 0; i < 3; i++) v[i].fromBufferAttribute(pos, idx ? idx.getX(t + i) : t + i).applyMatrix4(mesh.matrixWorld);
      normal.subVectors(v[1], v[0]).cross(edge.subVectors(v[2], v[0])).normalize();
      if (normal.y < 0.55) continue;
      for (const [i, j] of [[0, 0], [1, 1], [2, 2], [0, 1], [1, 2], [2, 0]]) {
        const p = new THREE.Vector3().addVectors(v[i], v[j]).multiplyScalar(0.5);
        p.y = easeStep(p.x, p.y, p.z);
        const key = `${Math.floor(p.x / bucket)},${Math.floor(p.z / bucket)}`;
        const list = tops.get(key);
        if (list) list.push(p);
        else tops.set(key, [p]);
      }
    }
  });
  const cut = (x: number, y: number, z: number): number => {
    let out = y;
    const reachAbove = front - z < TRAIL_END_DEPTH ? 10 : 5;
    const bx = Math.floor(x / bucket);
    const bz = Math.floor(z / bucket);
    for (let i = bx - 1; i <= bx + 1; i++) {
      for (let j = bz - 1; j <= bz + 1; j++) {
        for (const p of tops.get(`${i},${j}`) ?? []) {
          if (p.y - 0.35 < out && y - p.y < reachAbove && Math.hypot(p.x - x, p.z - z) < 2.8) out = p.y - 0.35;
        }
      }
    }
    return out;
  };
  return (mesh, x, y, z) => {
    if (mesh.includes('Andesite_Trail')) return easeStep(x, y, z);
    if (mesh.includes('_Trail') || mesh.includes('_Curbs')) return easeTrim(x, y, z);
    // The rim lookout deck roofs over the first switchbacks and seals the way down to the lake.
    if ((mesh.includes('_DeckPlanks') || mesh.includes('_Mirador')) && front - z > 39 && front - z < 45 && y > 28) return ground - 0.1;
    if (!mesh.includes('_CraterWalls') && !mesh.includes('_Paramo')) return y;
    if (Math.hypot(x, z) > radius - 3 && y < 8) return ground - 0.1;
    return cut(x, y, z);
  };
}

/** Geometry corrections for pack defects that would seal an entrance (landmark meters, before mounting). */
const LANDMARK_FIXUPS: Partial<Record<string, (root: THREE.Object3D) => Reshape>> = {
  // A 1 m marble base course runs straight across the three doorways: lower it to the threshold.
  LM_CatedralCuenca: (root) => {
    const front = new THREE.Box3().setFromObject(root).max.z;
    return (mesh, _x, y, z) =>
      mesh.includes('_Marble') && front - z > 17.2 && front - z < 18.1 && y > 2.2 && y < 2.4 ? 1.33 : y;
  },
  LM_Quilotoa: quilotoaReshape,
};

/** Slabs missing from a pack, in landmark meters; `depth` is measured behind the front edge. */
const LANDMARK_PATCHES: Partial<Record<string, { material: string; x: [number, number]; y: [number, number]; depth: [number, number] }[]>> = {
  // Gap between the rim landing and the first switchback down to the lake.
  LM_Quilotoa: [{ material: 'Andesite', x: [-5.6, 1.7], y: [35.6, 36], depth: [37.8, 39.9] }],
  // Threshold under the basilica main door.
  LM_Basilica: [{ material: 'Stone', x: [-2.8, 2.8], y: [2.9, 3.08], depth: [30.2, 31.3] }],
  // Threshold under the palace main door.
  LM_Carondelet: [{ material: 'Andesite', x: [-1.8, 1.8], y: [0, 0.17], depth: [5.8, 7.2] }],
};

interface Doorway {
  material: string;
  /** Centre of the opening across the facade. */
  x?: number;
  halfWidth: number;
  y: [number, number];
  depth: [number, number];
}

/** Openings missing from a pack: mouldings across doors, sealed walls and stair hatches (landmark meters). */
const LANDMARK_DOORWAYS: Partial<Record<string, Doorway[]>> = {
  // The museum's switchback stair ends under a roof terrace slab with no hatch.
  LM_Panecillo: [{ material: 'Concrete', x: 6.85, halfWidth: 0.9, y: [31.6, 32.2], depth: [65.4, 68.4] }],
  // The lighthouse has no doorway: open one in front of its first spiral step.
  LM_LasPenas: [
    { material: 'White', x: 8.25, halfWidth: 0.85, y: [65.2, 68.1], depth: [63.8, 66.4] },
    { material: 'Blue', x: 8.25, halfWidth: 0.85, y: [65.2, 68.1], depth: [63.8, 66.4] },
    { material: 'Wood', x: -5.75, halfWidth: 0.75, y: [65, 69.6], depth: [59.55, 60.15] },
  ],
  // The joint lines cross the door and the arcades like bars, so they go entirely; the plinth only opens at the door.
  LM_Carondelet: [
    { material: 'Andesite', halfWidth: Infinity, y: [0.95, 3.65], depth: [5.9, 6.05] },
    { material: 'Andesite', halfWidth: 1.8, y: [0.14, 0.76], depth: [5.8, 6.15] },
  ],
  LM_CasaArbol: [{ material: 'Wood', x: -4, halfWidth: 0.6, y: [13.52, 15.65], depth: [37.05, 37.45] }],
};

/** Splits the triangles inside the opening's height band into the parts around it. */
function openDoorway(geo: THREE.BufferGeometry, door: Doorway, front: number): THREE.BufferGeometry {
  const indexed = geo.index !== null;
  const flat = indexed ? geo.toNonIndexed() : geo;
  if (flat !== geo) geo.dispose();
  const pos = flat.getAttribute('position');
  const names = Object.keys(flat.attributes);
  const data: number[][] = names.map(() => []);
  const x0 = (door.x ?? 0) - door.halfWidth;
  const x1 = (door.x ?? 0) + door.halfWidth;
  const [d0, d1] = door.depth;
  const same = (v: number): number => v;
  const emit = (t: number, clampX = same, clampZ = same): void => {
    names.forEach((name, a) => {
      const attr = flat.getAttribute(name);
      for (let i = t; i < t + 3; i++) {
        for (let c = 0; c < attr.itemSize; c++) {
          const v = attr.getComponent(i, c);
          if (name !== 'position') data[a].push(v);
          else data[a].push(c === 0 ? clampX(v) : c === 2 ? clampZ(v) : v);
        }
      }
    });
  };
  for (let t = 0; t < pos.count; t += 3) {
    const xs = [pos.getX(t), pos.getX(t + 1), pos.getX(t + 2)];
    const ys = [pos.getY(t), pos.getY(t + 1), pos.getY(t + 2)];
    const depths = [front - pos.getZ(t), front - pos.getZ(t + 1), front - pos.getZ(t + 2)];
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const near = Math.min(...depths);
    const far = Math.max(...depths);
    if (Math.min(...ys) < door.y[0] || Math.max(...ys) > door.y[1] || maxX <= x0 || minX >= x1 || far < d0 || near > d1) {
      emit(t);
      continue;
    }
    if (minX < x0) emit(t, (x) => Math.min(x, x0));
    if (maxX > x1) emit(t, (x) => Math.max(x, x1));
    const inside = (x: number): number => Math.max(x0, Math.min(x1, x));
    if (near < d0) emit(t, inside, (z) => Math.max(z, front - d0));
    if (far > d1) emit(t, inside, (z) => Math.min(z, front - d1));
  }
  const out = new THREE.BufferGeometry();
  names.forEach((name, a) => out.setAttribute(name, new THREE.Float32BufferAttribute(data[a], flat.getAttribute(name).itemSize)));
  if (indexed) out.setIndex(Array.from({ length: data[names.indexOf('position')].length / 3 }, (_, i) => i));
  flat.dispose();
  return out;
}

export type BuildSteps<T> = Generator<'work' | 'wait', T, void>;

function drain<T>(steps: BuildSteps<T>): T {
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

function* buildMergedLandmark(
  nodeName: string,
  root: THREE.Object3D,
  mats: Record<string, THREE.MeshStandardMaterial>,
  cacheKey: string,
): BuildSteps<THREE.Group> {
  const cached = mergedCache.get(cacheKey);
  if (cached) return cached.clone(true);

  const buckets = new Map<THREE.MeshStandardMaterial, THREE.Mesh[]>();
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh || !m.geometry?.getAttribute('position')) return;
    const mat = resolveMaterial(m.name || nodeName, mats);
    const list = buckets.get(mat);
    if (list) list.push(m);
    else buckets.set(mat, [m]);
  });

  const fix = LANDMARK_FIXUPS[nodeName]?.(root);
  const patches = LANDMARK_PATCHES[nodeName] ?? [];
  const doorways = LANDMARK_DOORWAYS[nodeName] ?? [];
  const front = patches.length || doorways.length ? new THREE.Box3().setFromObject(root).max.z : 0;
  const group = new THREE.Group();
  group.name = `${nodeName}_merged`;
  for (const [mat, meshes] of buckets) {
    const withUv = !!mat.map || !!mat.normalMap || !!mat.roughnessMap;
    const matName = Object.keys(mats).find((k) => mats[k] === mat) ?? 'Mat';
    const geoms: THREE.BufferGeometry[] = [];
    for (const m of meshes) {
      const reshape = fix && ((x: number, y: number, z: number) => fix(m.name, x, y, z));
      let geo = toPlainGeometry(m.geometry, m.matrixWorld, withUv, mat.userData.uvMeters, reshape);
      for (const door of doorways) if (door.material === matName) geo = openDoorway(geo, door, front);
      geoms.push(geo);
      yield 'work';
    }
    for (const { material, x, y, depth } of patches) {
      if (material !== matName) continue;
      const slab = new THREE.BoxGeometry(x[1] - x[0], y[1] - y[0], depth[1] - depth[0]);
      const at = new THREE.Matrix4().makeTranslation((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, front - (depth[0] + depth[1]) / 2);
      geoms.push(toPlainGeometry(slab, at, withUv, mat.userData.uvMeters));
      slab.dispose();
    }
    if (mat.vertexColors) geoms.forEach(applyTint);
    const geo = mergeGeometries(geoms, false);
    for (const g of geoms) g.dispose();
    if (!geo) continue;
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `${nodeName}_${matName}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    group.add(mesh);
    yield 'work';
  }
  // Tag all cached merged landmark geometries & materials as sharedAsset so
  // unmount() / releaseGpuBuffers() never destroys GPU buffers still in mergedCache.
  markSharedAssets(group);
  mergedCache.set(cacheKey, group);
  return group.clone(true);
}

/**
 * Layered walk field of a landmark, in holder-local meters. Every cell keeps all the floors
 * (upward faces) and all the obstacle spans (walls, columns, railings, ceilings) above it, so
 * the player can walk under roofs and balconies while columns and railings still block.
 */
interface WalkField {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
  cell: number;
  cols: number;
  rows: number;
  /** Floor heights per cell, highest first. */
  floors: (Float32Array | null)[];
  /** Obstacle spans per cell as [bottom0, top0, bottom1, top1, ...]. */
  spans: (Float32Array | null)[];
  water: Map<number, number>;
  frontY: number;
}

const WALK_CELL = 0.25;
const WALK_BATCH = 4000;
/** Rise the player steps over (stair riser); obstacles shorter than this never block. */
export const LANDMARK_STEP = 0.75;
/** Free height the player needs above a floor. */
const LANDMARK_HEADROOM = 1.7;
const SWIM_REACH = 40;
const walkFieldCache = new Map<string, WalkField>();

function* buildWalkField(nodeName: string, merged: THREE.Object3D, cacheKey: string): BuildSteps<WalkField> {
  const hit = walkFieldCache.get(cacheKey);
  if (hit) return hit;
  const box = new THREE.Box3().setFromObject(merged);
  const cell = WALK_CELL;
  const cols = Math.ceil((box.max.x - box.min.x) / cell) + 1;
  const rows = Math.ceil((box.max.z - box.min.z) / cell) + 1;
  const floorLists: (number[] | undefined)[] = new Array(cols * rows);
  const spanLists: (number[] | undefined)[] = new Array(cols * rows);
  const ox = box.min.x;
  const oz = box.min.z;
  const half = cell * 0.5;
  const flankSpans: (number[] | undefined)[] = new Array(cols * rows);
  const trailCells = new Set<number>();
  const waterLevels = new Map<number, number>();

  // Distance from a point to segment (2D), used to catch near-vertical faces.
  const segDist = (px: number, pz: number, x1: number, z1: number, x2: number, z2: number): number => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len2 = dx * dx + dz * dz;
    let t = len2 > 1e-12 ? ((px - x1) * dx + (pz - z1) * dz) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * dx), pz - (z1 + t * dz));
  };

  const solids: THREE.Mesh[] = [];
  merged.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) solids.push(obj as THREE.Mesh);
  });
  let cellWork = 0;
  for (const mesh of solids) {
    const pos = mesh.geometry.getAttribute('position');
    const idx = mesh.geometry.getIndex();
    const count = idx ? idx.count : pos.count;
    const flank = nodeName === 'LM_Quilotoa' && /_(Rock|Grass)$/.test(mesh.name);
    const trail = nodeName === 'LM_Quilotoa' && mesh.name.endsWith('_Andesite');
    const lake = nodeName === 'LM_Quilotoa' && mesh.name.endsWith('_Water');
    for (let t = 0; t < count; t += 3) {
      const ia = idx ? idx.getX(t) : t;
      const ib = idx ? idx.getX(t + 1) : t + 1;
      const ic = idx ? idx.getX(t + 2) : t + 2;
      const ax = pos.getX(ia), ay = pos.getY(ia), az = pos.getZ(ia);
      const bx = pos.getX(ib), by = pos.getY(ib), bz = pos.getZ(ib);
      const cx = pos.getX(ic), cy = pos.getY(ic), cz = pos.getZ(ic);
      // Face normal (y share) decides floor vs obstacle; winding is unreliable, so use |ny|.
      const ux = bx - ax, uy = by - ay, uz = bz - az;
      const vx = cx - ax, vy = cy - ay, vz = cz - az;
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const nlen = Math.hypot(nx, ny, nz);
      if (nlen < 1e-12) continue;
      const isFloor = Math.abs(ny) / nlen > 0.55;
      const x0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - ox) / cell));
      const x1 = Math.min(cols - 1, Math.ceil((Math.max(ax, bx, cx) - ox) / cell));
      const z0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - oz) / cell));
      const z1 = Math.min(rows - 1, Math.ceil((Math.max(az, bz, cz) - oz) / cell));
      cellWork += 8 + Math.max(0, x1 - x0 + 1) * Math.max(0, z1 - z0 + 1);
      if (cellWork > 12000) {
        cellWork = 0;
        yield 'work';
      }
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      const yMin = Math.min(ay, by, cy);
      const yMax = Math.max(ay, by, cy);
      for (let zi = z0; zi <= z1; zi++) {
        const pz = oz + zi * cell;
        for (let xi = x0; xi <= x1; xi++) {
          const px = ox + xi * cell;
          const k = zi * cols + xi;
          let inside = false;
          let y = 0;
          if (Math.abs(d) > 1e-9) {
            const l1 = ((bz - cz) * (px - cx) + (cx - bx) * (pz - cz)) / d;
            const l2 = ((cz - az) * (px - cx) + (ax - cx) * (pz - cz)) / d;
            const l3 = 1 - l1 - l2;
            if (l1 >= -1e-4 && l2 >= -1e-4 && l3 >= -1e-4) {
              inside = true;
              y = l1 * ay + l2 * by + l3 * cy;
            }
          }
          if (isFloor) {
            if (!inside) continue;
            if (lake) {
              waterLevels.set(k, y);
              continue;
            }
            (floorLists[k] ??= []).push(y);
            if (trail) trailCells.add(k);
          } else {
            if (
              !inside &&
              segDist(px, pz, ax, az, bx, bz) > half &&
              segDist(px, pz, bx, bz, cx, cz) > half &&
              segDist(px, pz, cx, cz, ax, az) > half
            ) {
              continue;
            }
            if (flank) (flankSpans[k] ??= []).push(yMin, yMax);
            else (spanLists[k] ??= []).push(yMin, yMax);
          }
        }
      }
    }
  }
  yield 'work';

  // The flank's steep faces block everywhere except along the trail cut into it.
  const onTrail = (k: number): boolean =>
    [0, 1, -1, cols, -cols, 2, -2, 2 * cols, -2 * cols].some((d) => trailCells.has(k + d));
  flankSpans.forEach((spansOfCell, k) => {
    if (!onTrail(k)) (spanLists[k] ??= []).push(...spansOfCell!);
  });

  const floors: (Float32Array | null)[] = new Array(cols * rows).fill(null);
  const spans: (Float32Array | null)[] = new Array(cols * rows).fill(null);
  for (let k = 0; k < cols * rows; k++) {
    if (k % WALK_BATCH === WALK_BATCH - 1) yield 'work';
    const f = floorLists[k];
    if (f) {
      f.sort((p, q) => q - p);
      const out: number[] = [];
      for (const v of f) if (!out.length || out[out.length - 1] - v > 0.05) out.push(v);
      floors[k] = Float32Array.from(out);
    }
    const sp = spanLists[k];
    if (sp) {
      // Merge overlapping spans to keep queries cheap.
      const pairs: [number, number][] = [];
      for (let i = 0; i < sp.length; i += 2) pairs.push([sp[i], sp[i + 1]]);
      pairs.sort((p, q) => p[0] - q[0]);
      const out: number[] = [];
      for (const [lo, hi] of pairs) {
        if (out.length && lo <= out[out.length - 1] + 0.02) out[out.length - 1] = Math.max(out[out.length - 1], hi);
        else out.push(lo, hi);
      }
      spans[k] = Float32Array.from(out);
    }
  }

  yield 'work';

  // Close small seams (gaps between parts, the strip in front of the model) with the lowest
  // neighbouring floor, up to 3 cells (0.75 m) wide.
  for (let pass = 0; pass < 3; pass++) {
    const fill: [number, number][] = [];
    for (let zi = 0; zi < rows; zi++) {
      for (let xi = 0; xi < cols; xi++) {
        const k = zi * cols + xi;
        if (k % WALK_BATCH === WALK_BATCH - 1) yield 'work';
        if (floors[k]) continue;
        let low = Infinity;
        if (xi > 0 && floors[k - 1]) low = Math.min(low, floors[k - 1]![floors[k - 1]!.length - 1]);
        if (xi < cols - 1 && floors[k + 1]) low = Math.min(low, floors[k + 1]![floors[k + 1]!.length - 1]);
        if (zi > 0 && floors[k - cols]) low = Math.min(low, floors[k - cols]![floors[k - cols]!.length - 1]);
        if (zi < rows - 1 && floors[k + cols]) low = Math.min(low, floors[k + cols]![floors[k + cols]!.length - 1]);
        if (low < Infinity) fill.push([k, low]);
      }
    }
    for (const [k, v] of fill) floors[k] = Float32Array.of(v);
    yield 'work';
  }

  // Bridge narrow seams (≤ 0.5 m) between two surfaces of similar height, e.g. the slit between
  // a stair's last step and the threshold it leads to, so the player doesn't fall in. Every level is
  // checked, not just the highest one, because doorways sit under lintels and roofs.
  const bridges: [number, number][] = [];
  const open = (k: number, level: number): boolean => {
    const f = floors[k];
    return !f || f.every((v) => v < level - LANDMARK_HEADROOM || v > level + LANDMARK_STEP);
  };
  for (let zi = 0; zi < rows; zi++) {
    for (let xi = 0; xi < cols; xi++) {
      const k = zi * cols + xi;
      if (k % WALK_BATCH === WALK_BATCH - 1) yield 'work';
      for (const [dx, dz] of [[1, 0], [0, 1]] as const) {
        for (let gap = 1; gap <= 2; gap++) {
          const ax = xi - dx, az = zi - dz, bx = xi + dx * gap, bz = zi + dz * gap;
          if (ax < 0 || az < 0 || bx >= cols || bz >= rows) continue;
          const fa = floors[az * cols + ax];
          const fb = floors[bz * cols + bx];
          if (!fa || !fb) continue;
          for (const a of fa) {
            for (const b of fb) {
              const level = Math.min(a, b);
              if (Math.abs(a - b) > LANDMARK_STEP || !open(k, level)) continue;
              let empty = true;
              for (let g = 1; g < gap; g++) if (!open(k + g * (dz * cols + dx), level)) empty = false;
              if (!empty) continue;
              for (let g = 0; g < gap; g++) bridges.push([k + g * (dz * cols + dx), level]);
            }
          }
        }
      }
    }
  }
  yield 'work';
  for (const [k, v] of bridges) {
    const f = floors[k];
    if (!f) floors[k] = Float32Array.of(v);
    else if (open(k, v)) floors[k] = Float32Array.from([...f, v]).sort().reverse();
  }

  const water = new Map<number, number>();
  for (const [k, level] of waterLevels) if (!floors[k]?.some((v) => v > level - 0.1)) water.set(k, level);
  const fromShore = new Map<number, number>();
  const queue: number[] = [];
  for (const k of water.keys()) {
    if ([1, -1, cols, -cols].some((d) => !water.has(k + d) && floors[k + d])) {
      fromShore.set(k, 1);
      queue.push(k);
    }
  }
  for (let i = 0; i < queue.length; i++) {
    if (i % WALK_BATCH === WALK_BATCH - 1) yield 'work';
    const k = queue[i];
    for (const d of [1, -1, cols, -cols]) {
      if (!water.has(k + d) || fromShore.has(k + d) || fromShore.get(k)! * cell >= SWIM_REACH) continue;
      fromShore.set(k + d, fromShore.get(k)! + 1);
      queue.push(k + d);
    }
  }
  for (const [k, level] of water) {
    const steps = fromShore.get(k);
    floors[k] = steps === undefined ? null : Float32Array.of(level - Math.min(SWIM_DEPTH, steps * cell * 0.5));
    spans[k] = null;
  }

  // Front ground level: median of the front rows' lowest floor across the central 40% of the width.
  const samples: number[] = [];
  for (let zi = rows - 4; zi < rows; zi++) {
    for (let xi = Math.floor(cols * 0.3); xi < Math.ceil(cols * 0.7); xi++) {
      const f = floors[zi * cols + xi];
      if (f) samples.push(f[f.length - 1]);
    }
  }
  samples.sort((p, q) => p - q);
  const frontY = samples.length ? samples[Math.floor(samples.length / 2)] : box.min.y;
  const field: WalkField = { minX: ox, minZ: oz, maxX: box.max.x, maxZ: box.max.z, cell, cols, rows, floors, spans, water, frontY };
  walkFieldCache.set(cacheKey, field);
  return field;
}

/**
 * Highest surface of cell k the player can reach from fromY (rising at most `reach`) that has
 * headroom; null = blocked. Candidate surfaces are the cell's floors plus the tops of obstacle
 * spans, so the lip of a step whose top face falls in the next cell still counts as a step.
 */
function standOnCell(f: WalkField, k: number, fromY: number, reach: number): number | null {
  const floors = f.floors[k];
  const spans = f.spans[k];
  if (!floors && !spans) return null;
  let best: number | null = null;
  const consider = (s: number): void => {
    if (s > fromY + reach || (best !== null && s <= best)) return;
    const lo = s + LANDMARK_STEP;
    const hi = s + LANDMARK_HEADROOM;
    if (floors) {
      for (let j = 0; j < floors.length; j++) if (floors[j] > lo && floors[j] < hi) return;
    }
    if (spans) {
      for (let j = 0; j < spans.length; j += 2) if (spans[j + 1] > lo && spans[j] < hi) return;
    }
    best = s;
  };
  // Only the highest reachable surface may be stood on: if it has no headroom the cell is a wall.
  let top = -Infinity;
  if (floors) for (let j = 0; j < floors.length; j++) if (floors[j] <= fromY + reach && floors[j] > top) top = floors[j];
  if (spans) for (let j = 1; j < spans.length; j += 2) if (spans[j] <= fromY + reach && spans[j] > top) top = spans[j];
  if (top === -Infinity) return null;
  consider(top);
  return best;
}

/** Walkable surface of the landmark mounted in the current venue (world coordinates). */
export interface LandmarkWalk {
  venue: VenueTheme;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** True when (x, z) lies over the landmark's footprint. */
  covers(x: number, z: number): boolean;
  /**
   * Floor the player stands on at (x, z) coming from height fromY and rising at most `reach`;
   * null when it is a wall, a railing or empty space.
   */
  standAt(x: number, z: number, fromY: number, reach: number): number | null;
  /** Highest solid point of the landmark at (x, z) (roof, wall top…); -Infinity off the footprint. */
  topAt(x: number, z: number): number;
  /** Lowest solid surface more than 2 m above y at (x, z) (ceiling, vault, roof); Infinity under open sky. */
  ceilingAbove(x: number, z: number, y: number): number;
  /** True when solid geometry crosses the vertical interval [y0, y1] at (x, z). */
  solidBetween(x: number, z: number, y0: number, y1: number): boolean;
  waterAt(x: number, z: number): number | null;
}

let activeWalk: LandmarkWalk | null = null;

export function getLandmarkWalk(venue: VenueTheme): LandmarkWalk | null {
  return activeWalk && activeWalk.venue === venue ? activeWalk : null;
}

const activeLocalMatrix = new THREE.Matrix4();

export function landmarkLocalToWorld(venue: VenueTheme, x: number, y: number, z: number): THREE.Vector3 | null {
  return getLandmarkWalk(venue) ? new THREE.Vector3(x, y, z).applyMatrix4(activeLocalMatrix) : null;
}

function makeLandmarkWalk(venue: VenueTheme, f: WalkField, offX: number, offY: number, offZ: number): LandmarkWalk {
  const cellOf = (x: number, z: number): number => {
    const xi = Math.round((x - offX - f.minX) / f.cell);
    const zi = Math.round((z - offZ - f.minZ) / f.cell);
    if (xi < 0 || zi < 0 || xi >= f.cols || zi >= f.rows) return -1;
    return zi * f.cols + xi;
  };
  return {
    venue,
    minX: f.minX + offX,
    maxX: f.maxX + offX,
    minZ: f.minZ + offZ,
    maxZ: f.maxZ + offZ,
    covers(x: number, z: number): boolean {
      return cellOf(x, z) >= 0;
    },
    topAt(x: number, z: number): number {
      const k = cellOf(x, z);
      if (k < 0) return -Infinity;
      let top = -Infinity;
      const fl = f.floors[k];
      if (fl && fl.length) top = fl[0];
      const sp = f.spans[k];
      if (sp) for (let j = 1; j < sp.length; j += 2) if (sp[j] > top) top = sp[j];
      return top === -Infinity ? -Infinity : top + offY;
    },
    ceilingAbove(x: number, z: number, y: number): number {
      const k = cellOf(x, z);
      if (k < 0) return Infinity;
      const from = y - offY + 2;
      let low = Infinity;
      const fl = f.floors[k];
      if (fl) for (let j = 0; j < fl.length; j++) if (fl[j] > from && fl[j] < low) low = fl[j];
      const sp = f.spans[k];
      if (sp) for (let j = 0; j < sp.length; j += 2) if (sp[j] > from && sp[j] < low) low = sp[j];
      return low === Infinity ? Infinity : low + offY;
    },
    solidBetween(x: number, z: number, y0: number, y1: number): boolean {
      const k = cellOf(x, z);
      if (k < 0) return false;
      const lo = y0 - offY;
      const hi = y1 - offY;
      const fl = f.floors[k];
      if (fl) for (let j = 0; j < fl.length; j++) if (fl[j] >= lo && fl[j] <= hi) return true;
      const sp = f.spans[k];
      if (sp) for (let j = 0; j < sp.length; j += 2) if (sp[j + 1] >= lo && sp[j] <= hi) return true;
      return false;
    },
    waterAt(x: number, z: number): number | null {
      const level = f.water.get(cellOf(x, z));
      return level === undefined ? null : level + offY;
    },
    standAt(x: number, z: number, fromY: number, reach: number): number | null {
      const k = cellOf(x, z);
      if (k < 0) return null;
      const s = standOnCell(f, k, fromY - offY, reach);
      return s === null ? null : s + offY;
    },
  };
}

/**
 * The venue's name signboard stands at the back of the plaza, right where a walkable landmark
 * now begins: shrink it and move it to the plaza's back-left corner so it frames the monument
 * instead of hiding it.
 */
/**
 * Hides procedural pieces the walkable landmark replaces: anything tagged `replacedByLandmark`
 * (duplicate centrepieces, the mirador railing) and any prop whose centre lies on its footprint.
 */
function hideReplacedByLandmark(venueGroup: THREE.Group, walk: LandmarkWalk): void {
  const box = new THREE.Box3();
  const center = new THREE.Vector3();
  for (const child of venueGroup.children) {
    if (child.userData?.keepWithGlb || child.userData?.isSignboard) continue;
    if (child.userData?.replacedByLandmark) {
      child.visible = false;
      continue;
    }
    if ((child as THREE.InstancedMesh).isInstancedMesh || (child as THREE.Light).isLight) continue;
    box.setFromObject(child);
    if (box.isEmpty() || box.max.y < 0.1) continue;
    box.getCenter(center);
    if (center.x > walk.minX && center.x < walk.maxX && center.z > walk.minZ && center.z < walk.maxZ) {
      child.visible = false;
    }
  }
}

function moveSignboardsAside(venueGroup: THREE.Group): void {
  const signs = venueGroup.children.filter((c) => c.userData?.isSignboard && c.position.z < -4);
  if (!signs.length || signs[0].userData.movedAside) return;
  const anchor = signs[0].position.clone();
  for (const sign of signs) {
    const rel = sign.position.clone().sub(anchor).multiplyScalar(0.5);
    sign.position.set(-15.5 + rel.x, 3.1 + rel.y, -7.2 + rel.z);
    sign.scale.multiplyScalar(0.5);
    sign.rotation.y = 0.35;
    sign.userData.movedAside = true;
  }
}

export interface MountedLandmark {
  walk: LandmarkWalk | null;
  matrix: THREE.Matrix4;
}

function* mountLandmark(
  venue: VenueTheme,
  packScene: THREE.Object3D,
  spec: LandmarkSpec,
  venueGroup: THREE.Group,
  aniso: number,
): BuildSteps<MountedLandmark | null> {
  const src = packScene.getObjectByName(spec.nodeName);
  if (!src) return null;
  let walk: LandmarkWalk | null = null;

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
  if (spec.scale) {
    // Scale is relative to the pack's own units: include the export root's scale (Spline exports in cm).
    const parentScale = new THREE.Vector3(1, 1, 1);
    src.parent?.getWorldScale(parentScale);
    s = spec.scale * parentScale.x;
  } else if (spec.targetHeight && size.y > 0.001) s = spec.targetHeight / size.y;
  else if (spec.targetWidth && size.x > 0.001) s = spec.targetWidth / size.x;

  inner.scale.setScalar(s);
  inner.position.set(-center.x * s, -box.min.y * s, -center.z * s);

  const mats = getLandmarkMaterials(aniso);
  holder.updateMatrixWorld(true);
  // Packs reuse node names (the old and the HD Basílica are both LM_Basilica) and the merge bakes the scale in.
  const cacheKey = `${spec.pack}:${spec.nodeName}:${s.toFixed(5)}`;
  const merged = yield* buildMergedLandmark(spec.nodeName, clone, mats, cacheKey);
  holder.remove(inner);
  holder.add(merged);

  if (spec.walkable) {
    const field = yield* buildWalkField(spec.nodeName, merged, cacheKey);
    // The HD3 hills rest on large flats at their front level: lift them a hair so they never z-fight the venue ground.
    const offY = -field.frontY + (spec.pack === 'hd3' ? 0.02 : 0);
    const offZ = spec.walkable.frontZ - field.maxZ;
    holder.position.set(spec.x, offY, offZ);
    walk = makeLandmarkWalk(venue, field, spec.x, offY, offZ);
    moveSignboardsAside(venueGroup);
    hideReplacedByLandmark(venueGroup, walk);
  } else {
    const scaledHalfDepth = (size.z * s) * 0.5;
    // Guarantee EVERY non-walkable GLB landmark's front edge stays strictly behind the playable plaza (z <= -8.8)
    // so domes/buildings like LM_AgoraArbolito (Oct 2019) never jut over the player or objectives!
    const maxAllowedFrontZ = spec.nodeName === 'LM_EstadioAtahualpa' ? -18.0 : -8.8;
    const safeZ =
      spec.backdropFrontZ !== undefined
        ? Math.min(spec.backdropFrontZ, maxAllowedFrontZ) - scaledHalfDepth
        : Math.min(spec.z, maxAllowedFrontZ - scaledHalfDepth);
    holder.position.set(spec.x, 0, safeZ);
  }
  holder.rotation.y = spec.rotY ?? 0;
  holder.updateMatrix();
  inner.updateMatrix();
  const matrix = new THREE.Matrix4()
    .multiplyMatrices(holder.matrix, inner.matrix)
    .multiply(new THREE.Matrix4().makeTranslation(src.position.clone().negate()))
    .multiply(src.parent ? src.parent.matrixWorld.clone().invert() : new THREE.Matrix4());

  if (spec.hideBackdropZ !== undefined) {
    hideProceduralBackdrop(venueGroup, spec.hideBackdropZ, holder);
  }
  venueGroup.add(holder);
  return { walk, matrix };
}

let activeVenueToken = 0;
let pendingMount: Promise<void> | null = null;

function activate(mounted: MountedLandmark | null): void {
  if (!mounted) return;
  activeWalk = mounted.walk;
  activeLocalMatrix.copy(mounted.matrix);
}

export function cancelVenueLandmark(): void {
  activeWalk = null;
  pendingMount = null;
  activeVenueToken++;
}

export function* mountVenueLandmarkSteps(
  venue: VenueTheme,
  venueGroup: THREE.Group,
  aniso: number,
): BuildSteps<MountedLandmark | null> {
  const spec = VENUE_LANDMARKS[venue];
  if (!spec || spec.storyOnly) return null;
  let pack = packCache.get(spec.pack) ?? null;
  if (!pack) {
    let settled = false;
    void loadPack(spec.pack).then((scene) => {
      pack = scene;
      settled = true;
    });
    while (!settled) yield 'wait';
  }
  if (!pack) return null;
  return yield* mountLandmark(venue, pack, spec, venueGroup, aniso);
}

/** Settles once the current venue's landmark is mounted, or failed and left the procedural fallback. */
export function getPendingLandmark(): Promise<void> | null {
  return pendingMount;
}

export function attachVenueLandmarkGlb(
  venue: VenueTheme,
  venueGroup: THREE.Group,
  aniso: number,
): void {
  activeWalk = null;
  pendingMount = null;
  const token = ++activeVenueToken;
  const spec = VENUE_LANDMARKS[venue];
  if (!spec) return;
  const hit = packCache.get(spec.pack);
  if (hit) {
    activate(drain(mountLandmark(venue, hit, spec, venueGroup, aniso)));
    return;
  }
  const mount = loadPack(spec.pack)
    .then((packScene) => {
      if (!packScene || token !== activeVenueToken) return;
      activate(drain(mountLandmark(venue, packScene, spec, venueGroup, aniso)));
    })
    .finally(() => {
      if (pendingMount === mount) pendingMount = null;
    });
  pendingMount = mount;
}
