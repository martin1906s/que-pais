import * as THREE from 'three';
import { markSharedTexture } from './assetCache';

export interface ProceduralPbrSet {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

interface PbrSpec {
  size: number;
  repeat: number;
  normalStrength: number;
  roughnessBase: number;
  roughnessRange: number;
  heightAt: (nx: number, ny: number) => number;
}

const TAU = Math.PI * 2;

const periodicNoise = (nx: number, ny: number, fx: number, fy: number, phase = 0): number =>
  Math.sin(nx * fx + ny * fy + phase) * 0.5 +
  Math.cos(nx * (fx + 1) - ny * fy + phase * 1.37) * 0.5;

const tileHash = (ix: number, iy: number, period: number, seed: number): number => {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

const seamlessValueNoise = (u: number, v: number, freq: number, seed: number): number => {
  const x = u * freq;
  const y = v * freq;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = tileHash(x0, y0, freq, seed);
  const b = tileHash(x0 + 1, y0, freq, seed);
  const c = tileHash(x0, y0 + 1, freq, seed);
  const d = tileHash(x0 + 1, y0 + 1, freq, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
};

/**
 * Generates a tileable Sobel tangent-space `normalMap` and physically calibrated
 * `roughnessMap` (ZERO `bumpMap` — Three.js r187 drops bumpMap meshes on Windows GPUs).
 */
export function generateNormalAndRoughness(spec: PbrSpec): ProceduralPbrSet | null {
  if (typeof document === 'undefined') return null;
  try {
    const { size, repeat, normalStrength, roughnessBase, roughnessRange, heightAt } = spec;
    const heights = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      const ny = (y / size) * TAU;
      for (let x = 0; x < size; x++) {
        const nx = (x / size) * TAU;
        heights[y * size + x] = heightAt(nx, ny);
      }
    }

    const normalCanvas = document.createElement('canvas');
    normalCanvas.width = size;
    normalCanvas.height = size;
    const nCtx = normalCanvas.getContext('2d');
    if (!nCtx) return null;

    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = size;
    roughCanvas.height = size;
    const rCtx = roughCanvas.getContext('2d');
    if (!rCtx) return null;

    const nImg = nCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const nData = nImg.data;
    const rData = rImg.data;

    const sample = (sx: number, sy: number): number => {
      const wx = ((sx % size) + size) % size;
      const wy = ((sy % size) + size) % size;
      return heights[wy * size + wx];
    };

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const tl = sample(x - 1, y - 1);
        const tc = sample(x, y - 1);
        const tr = sample(x + 1, y - 1);
        const ml = sample(x - 1, y);
        const mr = sample(x + 1, y);
        const bl = sample(x - 1, y + 1);
        const bc = sample(x, y + 1);
        const br = sample(x + 1, y + 1);

        // Toroidal 3x3 Sobel gradient
        const dx = (tr + 2 * mr + br - (tl + 2 * ml + bl)) * normalStrength;
        const dy = (bl + 2 * bc + br - (tl + 2 * tc + tr)) * normalStrength;
        const invLen = 1 / Math.hypot(dx, dy, 1);

        const idx = (y * size + x) * 4;
        nData[idx] = Math.round(((-dx * invLen) * 0.5 + 0.5) * 255);
        nData[idx + 1] = Math.round(((-dy * invLen) * 0.5 + 0.5) * 255);
        nData[idx + 2] = Math.round(((invLen) * 0.5 + 0.5) * 255);
        nData[idx + 3] = 255;

        const h = heights[y * size + x];
        // Crevices stay slightly rougher; exposed ridges catch softer sheen
        const rough = Math.max(0.08, Math.min(0.99, roughnessBase + (0.5 - h) * roughnessRange));
        const rByte = Math.round(rough * 255);
        rData[idx] = rByte;
        rData[idx + 1] = rByte;
        rData[idx + 2] = rByte;
        rData[idx + 3] = 255;
      }
    }

    nCtx.putImageData(nImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    const normalMap = new THREE.CanvasTexture(normalCanvas);
    normalMap.colorSpace = THREE.NoColorSpace;
    normalMap.wrapS = THREE.RepeatWrapping;
    normalMap.wrapT = THREE.RepeatWrapping;
    normalMap.repeat.set(repeat, repeat);
    normalMap.anisotropy = 4;
    normalMap.generateMipmaps = true;
    normalMap.minFilter = THREE.LinearMipmapLinearFilter;
    normalMap.needsUpdate = true;

    const roughnessMap = new THREE.CanvasTexture(roughCanvas);
    roughnessMap.colorSpace = THREE.NoColorSpace;
    roughnessMap.wrapS = THREE.RepeatWrapping;
    roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.repeat.set(repeat, repeat);
    roughnessMap.anisotropy = 4;
    roughnessMap.generateMipmaps = true;
    roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
    roughnessMap.needsUpdate = true;

    markSharedTexture(normalMap);
    markSharedTexture(roughnessMap);
    return { normalMap, roughnessMap };
  } catch {
    return null;
  }
}

let terrainCache: ProceduralPbrSet | null | undefined;
let barkCache: ProceduralPbrSet | null | undefined;
let rockCache: ProceduralPbrSet | null | undefined;
let foliageCache: ProceduralPbrSet | null | undefined;
let plasterCache: ProceduralPbrSet | null | undefined;

/** Organic soil, grass tufts, and fine volcanic gravel PBR pair for terrain chunks. */
export function getTerrainPbrTextures(): ProceduralPbrSet | null {
  if (terrainCache !== undefined) return terrainCache;
  terrainCache = generateNormalAndRoughness({
    size: 128,
    repeat: 1,
    normalStrength: 2.35,
    roughnessBase: 0.88,
    roughnessRange: 0.24,
    heightAt: (nx, ny) => {
      const u = nx / TAU;
      const v = ny / TAU;
      const macro = seamlessValueNoise(u, v, 4, 11) * 0.45;
      const mid = seamlessValueNoise(u, v, 8, 23) * 0.3;
      const fine = seamlessValueNoise(u, v, 16, 41) * 0.16;
      const ripple = periodicNoise(nx, ny, 3, 2, 0.7) * 0.09;
      return macro + mid + fine + ripple;
    },
  });
  return terrainCache;
}

/** Vertical furrowed bark PBR pair for Andean/Amazonian trunks and branches. */
export function getBarkPbrTextures(): ProceduralPbrSet | null {
  if (barkCache !== undefined) return barkCache;
  barkCache = generateNormalAndRoughness({
    size: 128,
    repeat: 1,
    normalStrength: 3.4,
    roughnessBase: 0.92,
    roughnessRange: 0.18,
    heightAt: (nx, ny) => {
      const u = nx / TAU;
      const v = ny / TAU;
      const furrows = Math.sin(nx * 10 + Math.sin(ny * 2) * 1.4) * 0.32 + 0.5;
      const ridges = Math.cos(nx * 19 + Math.cos(ny * 3) * 0.8) * 0.14;
      const grain = seamlessValueNoise(u, v, 12, 71) * 0.26;
      return Math.max(0, Math.min(1, furrows + ridges + grain - 0.1));
    },
  });
  return barkCache;
}

/** Chiseled andesite / volcanic basalt PBR pair for rocks, cliffs, and masonry. */
export function getRockPbrTextures(): ProceduralPbrSet | null {
  if (rockCache !== undefined) return rockCache;
  rockCache = generateNormalAndRoughness({
    size: 128,
    repeat: 1,
    normalStrength: 3.2,
    roughnessBase: 0.84,
    roughnessRange: 0.3,
    heightAt: (nx, ny) => {
      const u = nx / TAU;
      const v = ny / TAU;
      const strata = Math.sin(ny * 4 + seamlessValueNoise(u, v, 4, 101) * 2.2) * 0.22;
      const facet = seamlessValueNoise(u, v, 6, 131) * 0.42;
      const crag = Math.abs(seamlessValueNoise(u, v, 12, 163) - 0.5) * 0.55;
      const pit = seamlessValueNoise(u, v, 24, 197) * 0.16;
      return Math.max(0, Math.min(1, 0.35 + strata + facet - crag + pit));
    },
  });
  return rockCache;
}

/** Leaf-vein micro-relief PBR pair for tree canopies, shrubs, and palm fronds. */
export function getFoliagePbrTextures(): ProceduralPbrSet | null {
  if (foliageCache !== undefined) return foliageCache;
  foliageCache = generateNormalAndRoughness({
    size: 128,
    repeat: 1,
    normalStrength: 1.9,
    roughnessBase: 0.72,
    roughnessRange: 0.28,
    heightAt: (nx, ny) => {
      const u = nx / TAU;
      const v = ny / TAU;
      const midrib = Math.exp(-Math.pow((u - 0.5) * 9, 2)) * 0.28;
      const veins = Math.sin((ny * 6 - Math.abs(u - 0.5) * 18)) * 0.12;
      const cells = seamlessValueNoise(u, v, 12, 211) * 0.38;
      const micro = seamlessValueNoise(u, v, 24, 241) * 0.22;
      return Math.max(0, Math.min(1, 0.25 + midrib + veins + cells + micro));
    },
  });
  return foliageCache;
}

/** Colonial lime-stucco / weathered concrete PBR pair for settlements and street furniture. */
export function getConcretePlasterPbrTextures(): ProceduralPbrSet | null {
  if (plasterCache !== undefined) return plasterCache;
  plasterCache = generateNormalAndRoughness({
    size: 128,
    repeat: 1,
    normalStrength: 2.0,
    roughnessBase: 0.8,
    roughnessRange: 0.26,
    heightAt: (nx, ny) => {
      const u = nx / TAU;
      const v = ny / TAU;
      const trowel = Math.sin(nx * 2 + seamlessValueNoise(u, v, 4, 307) * 3.0) * 0.12;
      const stucco = seamlessValueNoise(u, v, 10, 331) * 0.38;
      const aggregate = seamlessValueNoise(u, v, 20, 367) * 0.28;
      const pores = periodicNoise(nx, ny, 7, 5, 2.1) * 0.08;
      return Math.max(0, Math.min(1, 0.32 + trowel + stucco + aggregate + pores));
    },
  });
  return plasterCache;
}
