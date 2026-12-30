import * as THREE from 'three';
import { markSharedTexture } from './assetCache';
import cobbleDiffUrl from '../../../assets/textures/cobblestone_floor_03_diff.jpg';
import cobbleNorUrl from '../../../assets/textures/cobblestone_floor_03_nor.jpg';
import roofDiffUrl from '../../../assets/textures/clay_roof_tiles_02_diff.jpg';
import roofNorUrl from '../../../assets/textures/clay_roof_tiles_02_nor.jpg';
import feltDetailUrl from '../../../assets/textures/felt_detail.jpg';
import feltNorUrl from '../../../assets/textures/felt_nor.jpg';
import clayNorUrl from '../../../assets/textures/clay_nor.jpg';
import tweedDiffUrl from '../../../assets/textures/tweed_diff.jpg';
import tweedNorUrl from '../../../assets/textures/tweed_nor.jpg';

/**
 * Photo-scanned PBR textures from Poly Haven (CC0, https://polyhaven.com):
 * - "Cobblestone Floor 03" by Rob Tuytel (2.4 m tile)
 * - "Clay Roof Tiles 02" by Amal Kumar (2.5 m tile)
 * - "Caban" wool fleece by Rico Cilliers / colormass, as felt detail for clothes
 * Downscaled to 1K / 512 px JPG to stay light on mobile. clay_nor.jpg (plasticine
 * lumps, thumb presses and fingerprints) and tweed_* (herringbone wool with flecks
 * and soft cloth folds, for suits and trousers) are generated, not scanned.
 *
 * TextureLoader returns the texture at once and fills it in when the image arrives,
 * so materials can use these immediately.
 */
export interface PhotoTexturePair {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  /** Real-world size of one repeat, in metres. */
  tileMetres: number;
}

const loader = new THREE.TextureLoader();

/** Clones made before their image arrived; they need their own needsUpdate to upload. */
const pendingClones = new WeakMap<THREE.Texture, THREE.Texture[]>();

const downloads: Promise<void>[] = [];

export function photoTexturesReady(): Promise<unknown> {
  return Promise.all(downloads);
}

function load(url: string, srgb: boolean, aniso: number): THREE.Texture {
  let done = (): void => {};
  downloads.push(new Promise((resolve) => (done = resolve)));
  const tex = loader.load(
    url,
    (t) => {
      t.needsUpdate = true;
      for (const c of pendingClones.get(t) ?? []) c.needsUpdate = true;
      pendingClones.delete(t);
      done();
    },
    undefined,
    () => {
      console.warn(`[photoTextures] Failed to load ${url}`);
      done();
    },
  );
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = aniso;
  return markSharedTexture(tex);
}

let cobble: PhotoTexturePair | null = null;
let roof: PhotoTexturePair | null = null;

export function getCobblePhotoTextures(aniso: number): PhotoTexturePair {
  cobble ??= { map: load(cobbleDiffUrl, true, aniso), normalMap: load(cobbleNorUrl, false, aniso), tileMetres: 2.4 };
  return cobble;
}

export function getRoofPhotoTextures(aniso: number): PhotoTexturePair {
  roof ??= { map: load(roofDiffUrl, true, aniso), normalMap: load(roofNorUrl, false, aniso), tileMetres: 2.5 };
  return roof;
}

/** A copy of the pair sharing the same images but with its own repeat. */
export function withRepeat(pair: PhotoTexturePair, u: number, v: number): PhotoTexturePair {
  const cloneOf = (t: THREE.Texture) => {
    const c = t.clone();
    if (t.image) c.needsUpdate = true;
    else pendingClones.set(t, [...(pendingClones.get(t) ?? []), c]);
    return c;
  };
  const map = markSharedTexture(cloneOf(pair.map));
  const normalMap = markSharedTexture(cloneOf(pair.normalMap));
  map.repeat.set(u, v);
  normalMap.repeat.set(u, v);
  return { map, normalMap, tileMetres: pair.tileMetres };
}

let felt: PhotoTexturePair | null = null;
let clay: THREE.Texture | null = null;

/** Felt/wool cloth for the stop-motion look: grey detail (tinted by the material colour) + normal. */
export function getFeltTextures(aniso: number): PhotoTexturePair {
  if (!felt) {
    felt = { map: load(feltDetailUrl, true, aniso), normalMap: load(feltNorUrl, false, aniso), tileMetres: 0.27 };
    felt.map.repeat.set(1.6, 1.6);
    felt.normalMap.repeat.set(1.6, 1.6);
  }
  return felt;
}

/** Plasticine skin/hair normal map: soft lumps, thumb presses and fingerprints. */
export function getClayNormalMap(aniso: number): THREE.Texture {
  if (!clay) {
    clay = load(clayNorUrl, false, aniso);
    clay.repeat.set(1.2, 1.2);
  }
  return clay;
}

let tweed: PhotoTexturePair | null = null;

/** Herringbone tweed for coats and trousers: grey detail with wool flecks + weave and fold normals. */
export function getTweedTextures(aniso: number): PhotoTexturePair {
  if (!tweed) {
    tweed = { map: load(tweedDiffUrl, true, aniso), normalMap: load(tweedNorUrl, false, aniso), tileMetres: 0.3 };
    tweed.map.repeat.set(1.5, 1.5);
    tweed.normalMap.repeat.set(1.5, 1.5);
  }
  return tweed;
}
