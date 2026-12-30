import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const CACHE_NAME = 'que-pais-3d-cache-v1';
const bufferPromises = new Map<string, Promise<ArrayBuffer>>();
let sharedLoader: GLTFLoader | null = null;

function getLoader(): GLTFLoader {
  if (!sharedLoader) {
    sharedLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  }
  return sharedLoader;
}

const SHARED_TEXTURE_SLOTS = [
  'map',
  'normalMap',
  'bumpMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'aoMap',
  'alphaMap',
] as const;

const SHARED_GEOMETRIES = new WeakSet<THREE.BufferGeometry>();
const SHARED_MATERIALS = new WeakSet<THREE.Material>();
const SHARED_TEXTURES = new WeakSet<THREE.Texture>();
const SHARED_SOURCES = new WeakSet<THREE.Texture['source']>();
const SHARED_SKELETONS = new WeakSet<THREE.Skeleton>();
const REGISTERED_SHARED_TEXTURES = new Set<THREE.Texture>();

/**
 * Registers a texture (and its backing `Source`, protecting `.clone()` copies like `withRepeat`)
 * as a shared cache asset that must never be disposed by scene/actor teardowns.
 */
export function markSharedTexture<T extends THREE.Texture | null | undefined>(tex: T): T {
  if (tex && typeof tex === 'object' && 'isTexture' in tex) {
    tex.userData = { ...tex.userData, sharedAsset: true };
    SHARED_TEXTURES.add(tex);
    REGISTERED_SHARED_TEXTURES.add(tex);
    if (tex.source) SHARED_SOURCES.add(tex.source);
  }
  return tex;
}

/** Returns true if a texture (or its backing `Source`) belongs to any shared cache. */
export function isSharedTexture(tex: THREE.Texture | null | undefined): boolean {
  if (!tex) return false;
  if (tex.userData?.sharedAsset) return true;
  if (SHARED_TEXTURES.has(tex)) return true;
  return tex.source != null && SHARED_SOURCES.has(tex.source);
}

/** Registers a geometry as a shared cache asset. */
export function markSharedGeometry<T extends THREE.BufferGeometry>(geo: T): T {
  geo.userData = { ...geo.userData, sharedAsset: true };
  SHARED_GEOMETRIES.add(geo);
  return geo;
}

/** Returns true if a geometry belongs to any shared cache. */
export function isSharedGeometry(geo: THREE.BufferGeometry | null | undefined): boolean {
  if (!geo) return false;
  return Boolean(geo.userData?.sharedAsset) || SHARED_GEOMETRIES.has(geo);
}

function markMaterialTexturesShared(mat: THREE.Material): void {
  const record = mat as unknown as Record<string, unknown>;
  for (const slot of SHARED_TEXTURE_SLOTS) {
    const tex = record[slot] as THREE.Texture | null | undefined;
    markSharedTexture(tex);
  }
}

/** Registers a material and all of its assigned texture slots as shared cache assets. */
export function markSharedMaterial<T extends THREE.Material>(mat: T): T {
  mat.userData = { ...mat.userData, sharedAsset: true };
  SHARED_MATERIALS.add(mat);
  markMaterialTexturesShared(mat);
  return mat;
}

/** Returns true if a material belongs to any shared cache. */
export function isSharedMaterial(mat: THREE.Material | null | undefined): boolean {
  if (!mat) return false;
  return Boolean(mat.userData?.sharedAsset) || SHARED_MATERIALS.has(mat);
}

/**
 * Flags all uploaded shared textures for re-upload when a new `WebGLRenderer` starts
 * (HMR / React remount) or after `webglcontextrestored`.
 */
export function refreshSharedTexturesForNewRenderer(): void {
  for (const tex of REGISTERED_SHARED_TEXTURES) {
    if (tex.image) tex.needsUpdate = true;
  }
}

/**
 * Tags every geometry, material, material texture, and skeleton under `root` as shared
 * so scene teardowns never dispose GPU buffers owned by caches.
 */
export function markSharedAssets(root: THREE.Object3D): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.userData = { ...mesh.userData, sharedAsset: true };
    if (mesh.geometry) {
      markSharedGeometry(mesh.geometry);
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const mat of mats) {
      if (mat) markSharedMaterial(mat);
    }
    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh && (mesh as THREE.SkinnedMesh).skeleton) {
      SHARED_SKELETONS.add((mesh as THREE.SkinnedMesh).skeleton);
    }
  });
}

/**
 * Safely disposes only non-shared geometries, materials, textures,
 * `InstancedMesh` buffers, and `SkinnedMesh` skeletons under `root`.
 * Deduplicates references so shared resources are never double-disposed.
 */
export function disposeOwnedObject(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry && !isSharedGeometry(mesh.geometry)) {
      geometries.add(mesh.geometry);
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const mat of mats) {
      if (!mat || isSharedMaterial(mat)) continue;
      materials.add(mat);
      const record = mat as unknown as Record<string, unknown>;
      for (const slot of SHARED_TEXTURE_SLOTS) {
        const tex = record[slot] as THREE.Texture | null | undefined;
        if (tex && typeof tex === 'object' && 'isTexture' in tex && !isSharedTexture(tex)) {
          textures.add(tex);
        }
      }
    }
    if ((mesh as THREE.InstancedMesh).isInstancedMesh && !mesh.userData?.sharedAsset) {
      (mesh as THREE.InstancedMesh).dispose();
    }
    if (
      (mesh as THREE.SkinnedMesh).isSkinnedMesh &&
      !mesh.userData?.sharedAsset &&
      !SHARED_SKELETONS.has((mesh as THREE.SkinnedMesh).skeleton)
    ) {
      (mesh as THREE.SkinnedMesh).skeleton.dispose();
    }
  });

  for (const tex of textures) tex.dispose();
  for (const mat of materials) mat.dispose();
  for (const geo of geometries) geo.dispose();
}

async function fetchWithPersistentCache(url: string): Promise<ArrayBuffer> {
  if (typeof window !== 'undefined' && 'caches' in window && typeof window.caches?.open === 'function') {
    try {
      const cache = await window.caches.open(CACHE_NAME);
      const hit = await cache.match(url);
      if (hit) {
        return await hit.arrayBuffer();
      }
      const res = await fetch(url);
      if (res.ok) {
        try {
          await cache.put(url, res.clone());
        } catch {
          // Storage quota or opaque response: keep serving from memory
        }
        return await res.arrayBuffer();
      }
    } catch {
      // Cache API blocked/unavailable: fall through to regular fetch
    }
  }
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`[assetCache] Failed to fetch ${url}: ${res.status}`);
  }
  return await res.arrayBuffer();
}

/**
 * Loads a GLTF/GLB using persistent Cache Storage (Web & Android WebView)
 * plus in-memory promise deduplication, falling back to `GLTFLoader.loadAsync`.
 */
export async function loadCachedGltf(url: string): Promise<GLTF> {
  const loader = getLoader();
  if (typeof fetch !== 'function') {
    return loader.loadAsync(url);
  }
  try {
    let bufPromise = bufferPromises.get(url);
    if (!bufPromise) {
      bufPromise = fetchWithPersistentCache(url).catch((err) => {
        bufferPromises.delete(url);
        throw err;
      });
      bufferPromises.set(url, bufPromise);
    }
    const buf = await bufPromise;
    return await loader.parseAsync(buf.slice(0), '');
  } catch {
    return loader.loadAsync(url);
  }
}

export function clearAssetCacheForTests(): void {
  bufferPromises.clear();
}
