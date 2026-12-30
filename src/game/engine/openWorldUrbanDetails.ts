import * as THREE from 'three';
import { CAUSEWAY, WORLD_ROADS, WORLD_VENUES, gateOf } from './openWorldLayout';
import { SEA_LEVEL, rectDistance, regionAt, roadDistance, terrainHeight } from './openWorldTerrain';
import { ROAD_HALF, surfaceAt, townAt, type TownStyle } from './openWorldZones';
import { getBarkPbrTextures, getConcretePlasterPbrTextures, getFoliagePbrTextures } from './pbrProceduralTextures';

const LOW_POWER =
  typeof window !== 'undefined' &&
  ((typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) ||
    (typeof navigator !== 'undefined' && navigator.hardwareConcurrency <= 4));

const CROSSWALK_LIFT = 0.13;

interface WindUniforms {
  uTime: { value: number };
  uWindStrength: { value: number };
}

interface PartSpec {
  geometry: THREE.BufferGeometry;
  color: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
}

const hash2 = (x: number, z: number, seed = 0): number => {
  const s = Math.sin(x * 127.1 + z * 311.7 + seed * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

const insideVenue = (x: number, z: number, margin = 4): boolean => {
  for (let i = 0; i < WORLD_VENUES.length; i++) {
    if (rectDistance(x, z, WORLD_VENUES[i], margin) === 0) return true;
  }
  return false;
};

const onCauseway = (x: number, z: number): boolean =>
  x > CAUSEWAY.minX - 10 && x < CAUSEWAY.maxX + 10 && Math.abs(z - CAUSEWAY.z) < 28;

/**
 * Spatial hash grid for fast O(1) minimum-distance checks during world prop generation.
 */
class SpatialGrid {
  private readonly cellSize: number;
  private readonly cells = new Map<number, [number, number][]>();

  constructor(cellSize: number) {
    this.cellSize = cellSize;
  }

  private key(cx: number, cz: number): number {
    return (cx + 10000) * 20001 + (cz + 10000);
  }

  hasNear(x: number, z: number, radius: number): boolean {
    const r2 = radius * radius;
    const minCx = Math.floor((x - radius) / this.cellSize);
    const maxCx = Math.floor((x + radius) / this.cellSize);
    const minCz = Math.floor((z - radius) / this.cellSize);
    const maxCz = Math.floor((z + radius) / this.cellSize);
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const bucket = this.cells.get(this.key(cx, cz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const dx = bucket[i][0] - x;
          const dz = bucket[i][1] - z;
          if (dx * dx + dz * dz < r2) return true;
        }
      }
    }
    return false;
  }

  add(x: number, z: number): void {
    const cx = Math.floor(x / this.cellSize);
    const cz = Math.floor(z / this.cellSize);
    const k = this.key(cx, cz);
    let bucket = this.cells.get(k);
    if (!bucket) {
      bucket = [];
      this.cells.set(k, bucket);
    }
    bucket.push([x, z]);
  }
}

/**
 * Merges multiple primitive BufferGeometries into a single non-indexed BufferGeometry
 * with vertex colors, disposing the temporary part geometries afterward.
 */
function mergePartGeometries(parts: PartSpec[]): THREE.BufferGeometry {
  const prepared: { geo: THREE.BufferGeometry; color: THREE.Color }[] = [];
  let totalVerts = 0;
  const mat = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scl = new THREE.Vector3();

  for (const part of parts) {
    const nonIdx = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    part.geometry.dispose();
    if (part.position || part.rotation || part.scale) {
      pos.set(...(part.position ?? [0, 0, 0]));
      euler.set(...(part.rotation ?? [0, 0, 0]));
      quat.setFromEuler(euler);
      scl.set(...(part.scale ?? [1, 1, 1]));
      mat.compose(pos, quat, scl);
      nonIdx.applyMatrix4(mat);
    }
    if (!nonIdx.attributes.normal) nonIdx.computeVertexNormals();
    const count = nonIdx.attributes.position.count;
    totalVerts += count;
    prepared.push({ geo: nonIdx, color: new THREE.Color(part.color) });
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = new Float32Array(totalVerts * 3);

  let offset = 0;
  for (const { geo, color } of prepared) {
    const pAttr = geo.attributes.position as THREE.BufferAttribute;
    const nAttr = geo.attributes.normal as THREE.BufferAttribute;
    const count = pAttr.count;
    positions.set(pAttr.array as Float32Array, offset * 3);
    normals.set(nAttr.array as Float32Array, offset * 3);
    for (let i = 0; i < count; i++) {
      const idx = (offset + i) * 3;
      const uvIdx = (offset + i) * 2;
      const px = positions[idx];
      const py = positions[idx + 1];
      const pz = positions[idx + 2];
      const nx = Math.abs(normals[idx]);
      const ny = Math.abs(normals[idx + 1]);
      const nz = Math.abs(normals[idx + 2]);
      if (ny >= nx && ny >= nz) {
        uvs[uvIdx] = px * 0.6;
        uvs[uvIdx + 1] = pz * 0.6;
      } else if (nx >= nz) {
        uvs[uvIdx] = pz * 0.6;
        uvs[uvIdx + 1] = py * 0.6;
      } else {
        uvs[uvIdx] = px * 0.6;
        uvs[uvIdx + 1] = py * 0.6;
      }
      colors[idx] = color.r;
      colors[idx + 1] = color.g;
      colors[idx + 2] = color.b;
    }
    offset += count;
    geo.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  merged.computeBoundingSphere();
  return merged;
}

function createCrosswalkStripeGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.42, 2.5);
  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingSphere();
  return geo;
}

function createLampPoleGeometry(): THREE.BufferGeometry {
  const parts: PartSpec[] = [
    // Decorative cast-iron plinth base
    { geometry: new THREE.CylinderGeometry(0.16, 0.22, 0.55, 6), color: 0x252b30, position: [0, 0.275, 0] },
    // Lower collar ring
    { geometry: new THREE.CylinderGeometry(0.13, 0.17, 0.22, 6), color: 0x2f363d, position: [0, 0.65, 0] },
    // Main tapered shaft
    { geometry: new THREE.CylinderGeometry(0.065, 0.11, 4.4, 6), color: 0x282e34, position: [0, 2.95, 0] },
    // Upper capital collar
    { geometry: new THREE.CylinderGeometry(0.13, 0.08, 0.2, 6), color: 0x343c44, position: [0, 5.15, 0] },
    // Outreach bracket arm extending toward street (+Z)
    { geometry: new THREE.BoxGeometry(0.08, 0.08, 1.05), color: 0x252b30, position: [0, 5.08, 0.5], rotation: [-0.14, 0, 0] },
    // Decorative diagonal strut under bracket
    { geometry: new THREE.BoxGeometry(0.05, 0.05, 0.72), color: 0x2f363d, position: [0, 4.78, 0.3], rotation: [-0.68, 0, 0] },
    // Lantern roof cap
    { geometry: new THREE.ConeGeometry(0.24, 0.22, 6), color: 0x1d2226, position: [0, 5.34, 0.96] },
  ];
  return mergePartGeometries(parts);
}

function createLampLanternGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.15, 0.11, 0.34, 6);
  geo.translate(0, 5.06, 0.96);
  geo.computeBoundingSphere();
  return geo;
}

function createBenchGeometry(): THREE.BufferGeometry {
  const parts: PartSpec[] = [
    // Seat wooden slats
    { geometry: new THREE.BoxGeometry(1.78, 0.06, 0.22), color: 0x8b5a34, position: [0, 0.46, 0.12] },
    { geometry: new THREE.BoxGeometry(1.78, 0.06, 0.22), color: 0x7d4f2c, position: [0, 0.46, -0.14] },
    // Backrest wooden slats
    { geometry: new THREE.BoxGeometry(1.78, 0.16, 0.055), color: 0x8b5a34, position: [0, 0.72, -0.27], rotation: [-0.16, 0, 0] },
    { geometry: new THREE.BoxGeometry(1.78, 0.16, 0.055), color: 0x7d4f2c, position: [0, 0.92, -0.31], rotation: [-0.16, 0, 0] },
    // Left & right cast-iron leg frames
    { geometry: new THREE.BoxGeometry(0.07, 0.48, 0.56), color: 0x23282d, position: [-0.74, 0.24, -0.02] },
    { geometry: new THREE.BoxGeometry(0.07, 0.48, 0.56), color: 0x23282d, position: [0.74, 0.24, -0.02] },
    // Armrests & backrest supports
    { geometry: new THREE.BoxGeometry(0.06, 0.52, 0.07), color: 0x23282d, position: [-0.74, 0.72, -0.28], rotation: [-0.16, 0, 0] },
    { geometry: new THREE.BoxGeometry(0.06, 0.52, 0.07), color: 0x23282d, position: [0.74, 0.72, -0.28], rotation: [-0.16, 0, 0] },
    { geometry: new THREE.BoxGeometry(0.06, 0.05, 0.48), color: 0x2d3339, position: [-0.74, 0.66, 0.0] },
    { geometry: new THREE.BoxGeometry(0.06, 0.05, 0.48), color: 0x2d3339, position: [0.74, 0.66, 0.0] },
  ];
  return mergePartGeometries(parts);
}

function createRecyclingBinGeometry(): THREE.BufferGeometry {
  const parts: PartSpec[] = [
    // Concrete/steel base collar
    { geometry: new THREE.CylinderGeometry(0.24, 0.27, 0.12, 8), color: 0x3b4046, position: [0, 0.06, 0] },
    // Main bin drum (white base so instance color tints cleanly)
    { geometry: new THREE.CylinderGeometry(0.23, 0.21, 0.76, 8), color: 0xe6ebee, position: [0, 0.5, 0] },
    // Dark recessed rim
    { geometry: new THREE.CylinderGeometry(0.24, 0.24, 0.08, 8), color: 0x242a30, position: [0, 0.9, 0] },
    // Domed rain hood
    { geometry: new THREE.CylinderGeometry(0.16, 0.25, 0.16, 8), color: 0x353c44, position: [0, 1.02, 0] },
  ];
  return mergePartGeometries(parts);
}

function createHydrantGeometry(): THREE.BufferGeometry {
  const parts: PartSpec[] = [
    // Base flange
    { geometry: new THREE.CylinderGeometry(0.2, 0.23, 0.12, 8), color: 0x8f1d1d, position: [0, 0.06, 0] },
    // Main cast-iron barrel
    { geometry: new THREE.CylinderGeometry(0.14, 0.16, 0.62, 8), color: 0xc22727, position: [0, 0.43, 0] },
    // Side nozzle caps
    { geometry: new THREE.CylinderGeometry(0.055, 0.055, 0.42, 6), color: 0xb02222, position: [0, 0.56, 0], rotation: [0, 0, Math.PI / 2] },
    // Front steamer port
    { geometry: new THREE.CylinderGeometry(0.065, 0.065, 0.12, 6), color: 0x9e1f1f, position: [0, 0.44, 0.16], rotation: [Math.PI / 2, 0, 0] },
    // Domed bonnet
    { geometry: new THREE.SphereGeometry(0.15, 7, 5), color: 0xc22727, position: [0, 0.74, 0], scale: [1, 0.7, 1] },
    // Top pentagon operating nut
    { geometry: new THREE.CylinderGeometry(0.04, 0.05, 0.09, 5), color: 0xd4d8dc, position: [0, 0.87, 0] },
  ];
  return mergePartGeometries(parts);
}

function createUrbanTreeTrunkGeometry(): THREE.BufferGeometry {
  const parts: PartSpec[] = [
    // Root flare
    { geometry: new THREE.CylinderGeometry(0.2, 0.32, 0.5, 6), color: 0x523c2a, position: [0, 0.25, 0] },
    // Main trunk
    { geometry: new THREE.CylinderGeometry(0.14, 0.21, 2.6, 6), color: 0x5c4330, position: [0, 1.75, 0] },
    // Primary fork branches
    { geometry: new THREE.CylinderGeometry(0.07, 0.12, 1.25, 5), color: 0x563f2d, position: [0.32, 3.3, 0.18], rotation: [0.22, 0, -0.46] },
    { geometry: new THREE.CylinderGeometry(0.07, 0.11, 1.2, 5), color: 0x563f2d, position: [-0.3, 3.25, -0.2], rotation: [-0.26, 0, 0.44] },
    { geometry: new THREE.CylinderGeometry(0.06, 0.1, 1.1, 5), color: 0x563f2d, position: [0.05, 3.35, -0.32], rotation: [-0.45, 0, -0.08] },
  ];
  return mergePartGeometries(parts);
}

function createUrbanTreeCanopyGeometry(): THREE.BufferGeometry {
  // Light neutral vertex shading so instance color drives olive/emerald/jacaranda hues
  const parts: PartSpec[] = [
    { geometry: new THREE.DodecahedronGeometry(1.55, 1), color: 0xf4f7f2, position: [0, 4.35, 0], scale: [1.18, 0.84, 1.15] },
    { geometry: new THREE.DodecahedronGeometry(1.15, 0), color: 0xe2ece0, position: [0.95, 3.95, 0.45], scale: [1.05, 0.82, 0.98] },
    { geometry: new THREE.DodecahedronGeometry(1.1, 0), color: 0xd8e5d6, position: [-0.88, 3.9, -0.52], scale: [1.02, 0.85, 1.05] },
    { geometry: new THREE.DodecahedronGeometry(0.95, 0), color: 0xffffff, position: [0.15, 5.15, -0.15], scale: [1.1, 0.72, 1.05] },
  ];
  return mergePartGeometries(parts);
}

function createPalmTrunkGeometry(): THREE.BufferGeometry {
  const parts: PartSpec[] = [];
  const segments = 6;
  let curY = 0;
  let curZ = 0;
  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const rBot = 0.24 - t0 * 0.11;
    const rTop = 0.24 - t1 * 0.11;
    const segH = 1.05;
    const tilt = 0.04 + t0 * 0.14;
    const color = i % 2 === 0 ? 0x7c634b : 0x6b543f;
    parts.push({
      geometry: new THREE.CylinderGeometry(rTop, rBot, segH + 0.08, 6),
      color,
      position: [0, curY + segH * 0.5, curZ + Math.sin(tilt) * segH * 0.5],
      rotation: [tilt, 0, 0],
    });
    curY += Math.cos(tilt) * segH;
    curZ += Math.sin(tilt) * segH;
  }
  return mergePartGeometries(parts);
}

function createPalmCrownGeometry(): THREE.BufferGeometry {
  const crownY = 6.18;
  const crownZ = 0.64;
  const parts: PartSpec[] = [
    // Central coconut/heart cluster
    { geometry: new THREE.DodecahedronGeometry(0.32, 0), color: 0x5e4a2f, position: [0, crownY - 0.1, crownZ] },
  ];
  const frondCount = 7;
  for (let i = 0; i < frondCount; i++) {
    const angle = (i / frondCount) * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    // Inner arching frond blade
    parts.push({
      geometry: new THREE.BoxGeometry(0.52, 0.07, 1.45),
      color: i % 2 === 0 ? 0xeaf5e1 : 0xd6e9c8,
      position: [sin * 0.72, crownY + 0.28, crownZ + cos * 0.72],
      rotation: [0, angle, 0],
    });
    // Outer drooping frond tip
    parts.push({
      geometry: new THREE.BoxGeometry(0.4, 0.06, 1.3),
      color: i % 2 === 0 ? 0xd9ebc9 : 0xc8dfa8,
      position: [sin * 1.72, crownY - 0.08, crownZ + cos * 1.72],
      rotation: [0, angle, 0],
    });
  }
  return mergePartGeometries(parts);
}

/**
 * Injects lightweight GPU wind-sway displacement into a MeshStandardMaterial
 * so instanced foliage sways smoothly with zero per-frame CPU matrix uploads.
 */
function attachWindSway(
  material: THREE.MeshStandardMaterial,
  uniforms: WindUniforms,
  baseHeightY: number,
  amplitude: number,
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWindStrength = uniforms.uWindStrength;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uWindStrength;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float windH = max(0.0, transformed.y - ${baseHeightY.toFixed(2)});
        float windPhase = 0.0;
        #ifdef USE_INSTANCING
          windPhase = instanceMatrix[3][0] * 0.13 + instanceMatrix[3][2] * 0.17;
        #endif
        float gust = sin(uTime * 1.45 + windPhase) + 0.35 * sin(uTime * 3.15 + windPhase * 1.73);
        float sway = gust * ${amplitude.toFixed(4)} * uWindStrength * windH;
        transformed.x += sway;
        transformed.z += sway * 0.55;`,
      );
  };
  material.customProgramCacheKey = () => `urban_wind_${baseHeightY.toFixed(1)}_${amplitude.toFixed(3)}`;
}

export class OpenWorldUrbanDetails {
  readonly group = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly meshes: THREE.InstancedMesh[] = [];

  private readonly lanternMat: THREE.MeshStandardMaterial;
  private readonly poleMat: THREE.MeshStandardMaterial;
  private readonly crosswalkMat: THREE.MeshStandardMaterial;
  private readonly furnitureMat: THREE.MeshStandardMaterial;

  private readonly windUniforms: WindUniforms = {
    uTime: { value: 0 },
    uWindStrength: { value: 1.0 },
  };

  private currentNightGlow = 0.08;
  private currentWindStrength = 1.0;
  private propCount = 0;

  constructor(scene: THREE.Scene) {
    this.group.name = 'OpenWorldUrbanDetails';

    // Materials (all MeshStandardMaterial with realistic PBR roughness/metalness)
    this.crosswalkMat = new THREE.MeshStandardMaterial({
      color: 0xf4f2ea,
      roughness: 0.78,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    this.poleMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.42,
      metalness: 0.76,
    });
    this.lanternMat = new THREE.MeshStandardMaterial({
      color: 0xfff4d6,
      emissive: new THREE.Color(0xffc76e),
      emissiveIntensity: this.currentNightGlow,
      roughness: 0.22,
      metalness: 0.05,
    });
    const plasterPbr = getConcretePlasterPbrTextures();
    const barkPbr = getBarkPbrTextures();
    const foliagePbr = getFoliagePbrTextures();

    this.furnitureMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.62,
      metalness: 0.28,
      ...(plasterPbr
        ? {
            normalMap: plasterPbr.normalMap,
            normalScale: new THREE.Vector2(0.7, 0.7),
            roughnessMap: plasterPbr.roughnessMap,
          }
        : {}),
    });
    const trunkMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.02,
      ...(barkPbr
        ? {
            normalMap: barkPbr.normalMap,
            normalScale: new THREE.Vector2(1.0, 1.0),
            roughnessMap: barkPbr.roughnessMap,
          }
        : {}),
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.82,
      metalness: 0.02,
      ...(foliagePbr
        ? {
            normalMap: foliagePbr.normalMap,
            normalScale: new THREE.Vector2(0.8, 0.8),
            roughnessMap: foliagePbr.roughnessMap,
          }
        : {}),
    });
    const palmCrownMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.76,
      metalness: 0.04,
      ...(foliagePbr
        ? {
            normalMap: foliagePbr.normalMap,
            normalScale: new THREE.Vector2(0.8, 0.8),
            roughnessMap: foliagePbr.roughnessMap,
          }
        : {}),
    });

    attachWindSway(canopyMat, this.windUniforms, 2.8, 0.055);
    attachWindSway(palmCrownMat, this.windUniforms, 5.2, 0.095);

    this.materials.push(
      this.crosswalkMat,
      this.poleMat,
      this.lanternMat,
      this.furnitureMat,
      trunkMat,
      canopyMat,
      palmCrownMat,
    );

    // Placement buffers
    const crosswalkMatrices: THREE.Matrix4[] = [];
    const lampMatrices: THREE.Matrix4[] = [];
    const lampPoleColors: THREE.Color[] = [];
    const lampLanternColors: THREE.Color[] = [];
    const benchMatrices: THREE.Matrix4[] = [];
    const binMatrices: THREE.Matrix4[] = [];
    const binColors: THREE.Color[] = [];
    const hydrantMatrices: THREE.Matrix4[] = [];
    const sierraTreeMatrices: THREE.Matrix4[] = [];
    const sierraCanopyColors: THREE.Color[] = [];
    const palmMatrices: THREE.Matrix4[] = [];
    const palmColors: THREE.Color[] = [];

    this.collectCrosswalks(crosswalkMatrices);
    this.collectSidewalkProps(
      lampMatrices,
      lampPoleColors,
      lampLanternColors,
      benchMatrices,
      binMatrices,
      binColors,
      hydrantMatrices,
      sierraTreeMatrices,
      sierraCanopyColors,
      palmMatrices,
      palmColors,
    );

    // 1. Crosswalk zebra stripes (1 draw call)
    this.addInstanced(createCrosswalkStripeGeometry(), this.crosswalkMat, crosswalkMatrices);
    // 2-3. Street lamps: iron poles + glowing lanterns (2 draw calls)
    this.addInstanced(createLampPoleGeometry(), this.poleMat, lampMatrices, lampPoleColors);
    this.addInstanced(createLampLanternGeometry(), this.lanternMat, lampMatrices, lampLanternColors);
    // 4. Park / sidewalk benches (1 draw call)
    this.addInstanced(createBenchGeometry(), this.furnitureMat, benchMatrices);
    // 5. Municipal recycling bins (1 draw call)
    this.addInstanced(createRecyclingBinGeometry(), this.furnitureMat, binMatrices, binColors);
    // 6. Cast-iron fire hydrants (1 draw call)
    this.addInstanced(createHydrantGeometry(), this.furnitureMat, hydrantMatrices);
    // 7-8. Andean urban street trees: trunks + wind-sway canopies (2 draw calls)
    this.addInstanced(createUrbanTreeTrunkGeometry(), trunkMat, sierraTreeMatrices);
    this.addInstanced(createUrbanTreeCanopyGeometry(), canopyMat, sierraTreeMatrices, sierraCanopyColors);
    // 9-10. Coastal/tropical urban palms: trunks + wind-sway crowns (2 draw calls)
    this.addInstanced(createPalmTrunkGeometry(), trunkMat, palmMatrices);
    this.addInstanced(createPalmCrownGeometry(), palmCrownMat, palmMatrices, palmColors);

    // Total draw calls <= 10 (strictly <= 12)
    this.propCount =
      crosswalkMatrices.length +
      lampMatrices.length +
      benchMatrices.length +
      binMatrices.length +
      hydrantMatrices.length +
      sierraTreeMatrices.length +
      palmMatrices.length;

    this.group.traverse((obj) => {
      obj.matrixAutoUpdate = false;
      obj.updateMatrix();
    });
    scene.add(this.group);
  }

  private addInstanced(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    matrices: THREE.Matrix4[],
    colors?: THREE.Color[],
  ): void {
    if (matrices.length === 0) {
      geometry.dispose();
      return;
    }
    this.geometries.push(geometry);
    const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
    for (let i = 0; i < matrices.length; i++) {
      mesh.setMatrixAt(i, matrices[i]);
      if (colors) mesh.setColorAt(i, colors[i]);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.frustumCulled = false;
    this.meshes.push(mesh);
    this.group.add(mesh);
  }

  private collectCrosswalks(out: THREE.Matrix4[]): void {
    const placed = new SpatialGrid(16);
    const nodeDegree = new Map<string, number>();

    for (const road of WORLD_ROADS) {
      for (let i = 0; i < road.length; i++) {
        const key = `${Math.round(road[i][0])},${Math.round(road[i][1])}`;
        const add = i === 0 || i === road.length - 1 ? 1 : 2;
        nodeDegree.set(key, (nodeDegree.get(key) ?? 0) + add);
      }
    }

    const tangent = new THREE.Vector3();
    const right = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const basis = new THREE.Matrix4();

    const stampCrosswalk = (cx: number, cz: number, dx: number, dz: number): void => {
      if (onCauseway(cx, cz)) return;
      const surface = surfaceAt(cx, cz);
      if (surface === 'dirt') return;
      const centerH = terrainHeight(cx, cz);
      if (centerH < SEA_LEVEL + 0.5) return;
      if (placed.hasNear(cx, cz, 12)) return;
      placed.add(cx, cz);

      const px = -dz;
      const pz = dx;
      const halfRoad = ROAD_HALF[surface] - 0.55;
      const stripeCount = LOW_POWER ? 5 : 6;
      const span = halfRoad * 2;
      const step = stripeCount > 1 ? span / (stripeCount - 1) : 0;

      for (let i = 0; i < stripeCount; i++) {
        const lat = -halfRoad + i * step;
        const sx = cx + px * lat;
        const sz = cz + pz * lat;
        const hMid = terrainHeight(sx, sz);
        const hFront = terrainHeight(sx + dx * 1.15, sz + dz * 1.15);
        const hBack = terrainHeight(sx - dx * 1.15, sz - dz * 1.15);
        const hRight = terrainHeight(sx + px * 0.4, sz + pz * 0.4);
        const hLeft = terrainHeight(sx - px * 0.4, sz - pz * 0.4);

        tangent.set(dx * 2.3, hFront - hBack, dz * 2.3).normalize();
        right.set(px * 0.8, hRight - hLeft, pz * 0.8).normalize();
        normal.crossVectors(tangent, right).normalize();
        if (normal.y < 0) normal.negate();
        right.crossVectors(normal, tangent).normalize();

        basis.makeBasis(right, normal, tangent);
        const y = Math.max(hMid, (hFront + hBack) * 0.5) + CROSSWALK_LIFT;
        basis.setPosition(sx, y, sz);
        out.push(basis.clone());
      }
    };

    // Place crosswalks at road intersections inside urban towns
    for (const road of WORLD_ROADS) {
      for (let s = 1; s < road.length; s++) {
        const [ax, az] = road[s - 1];
        const [bx, bz] = road[s];
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 14) continue;
        const dx = (bx - ax) / len;
        const dz = (bz - az) / len;

        const degA = nodeDegree.get(`${Math.round(ax)},${Math.round(az)}`) ?? 0;
        const degB = nodeDegree.get(`${Math.round(bx)},${Math.round(bz)}`) ?? 0;

        if (degA >= 3 && townAt(ax, az, 25)) {
          stampCrosswalk(ax + dx * 6.0, az + dz * 6.0, dx, dz);
        }
        if (degB >= 3 && townAt(bx, bz, 25)) {
          stampCrosswalk(bx - dx * 6.0, bz - dz * 6.0, dx, dz);
        }
      }
    }

    // Also place crosswalks near urban plazas / venue gates
    for (const venue of WORLD_VENUES) {
      const [gx, gz] = gateOf(venue);
      if (!townAt(gx, gz, 35)) continue;
      // Find closest road segment direction near the gate
      let bestDist = Infinity;
      let bestX = gx;
      let bestZ = gz;
      let bestDx = 1;
      let bestDz = 0;

      for (const road of WORLD_ROADS) {
        for (let s = 1; s < road.length; s++) {
          const [ax, az] = road[s - 1];
          const [bx, bz] = road[s];
          const rdx = bx - ax;
          const rdz = bz - az;
          const len2 = rdx * rdx + rdz * rdz;
          if (len2 < 1) continue;
          const t = Math.min(1, Math.max(0, ((gx - ax) * rdx + (gz - az) * rdz) / len2));
          const px = ax + rdx * t;
          const pz = az + rdz * t;
          const d = Math.hypot(gx - px, gz - pz);
          if (d < bestDist) {
            const len = Math.sqrt(len2);
            bestDist = d;
            bestX = px;
            bestZ = pz;
            bestDx = rdx / len;
            bestDz = rdz / len;
          }
        }
      }

      if (bestDist < 18) {
        stampCrosswalk(bestX, bestZ, bestDx, bestDz);
      }
    }
  }

  private collectSidewalkProps(
    lampMatrices: THREE.Matrix4[],
    lampPoleColors: THREE.Color[],
    lampLanternColors: THREE.Color[],
    benchMatrices: THREE.Matrix4[],
    binMatrices: THREE.Matrix4[],
    binColors: THREE.Color[],
    hydrantMatrices: THREE.Matrix4[],
    sierraTreeMatrices: THREE.Matrix4[],
    sierraCanopyColors: THREE.Color[],
    palmMatrices: THREE.Matrix4[],
    palmColors: THREE.Color[],
  ): void {
    const lampGrid = new SpatialGrid(24);
    const furnitureGrid = new SpatialGrid(24);
    const treeGrid = new SpatialGrid(20);

    const lampSpacing = LOW_POWER ? 30 : 21;
    const benchSpacing = LOW_POWER ? 46 : 30;
    const binSpacing = LOW_POWER ? 52 : 34;
    const hydrantSpacing = LOW_POWER ? 68 : 48;
    const treeSpacing = LOW_POWER ? 25 : 17;
    const walkStep = LOW_POWER ? 18 : 12;

    const dummy = new THREE.Object3D();
    const binPalette = [0x2e7d4f, 0x2563a8, 0x4b5563];
    const sierraFoliagePalette = [0x4c7c38, 0x5c8a3e, 0x3f6e33, 0x6b9342, 0x765fa8]; // Last entry: Quito jacaranda
    const palmPalette = [0x4f8a36, 0x5f963d, 0x427a2e];

    const isUrbanStyle = (style: TownStyle): boolean =>
      style === 'colonial' || style === 'modern' || style === 'city';

    for (const road of WORLD_ROADS) {
      for (let s = 1; s < road.length; s++) {
        const [ax, az] = road[s - 1];
        const [bx, bz] = road[s];
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 16) continue;
        const dx = (bx - ax) / len;
        const dz = (bz - az) / len;
        const px = -dz;
        const pz = dx;

        for (let t = 8; t <= len - 8; t += walkStep) {
          const rx = ax + dx * t;
          const rz = az + dz * t;
          if (onCauseway(rx, rz)) continue;
          const town = townAt(rx, rz, 30);
          if (!town) continue;

          const surface = surfaceAt(rx, rz);
          const urban = isUrbanStyle(town.style);
          const sides = urban ? [1, -1] : [hash2(rx, rz, 1) < 0.5 ? 1 : -1];

          for (const side of sides) {
            // 1. Street Lamps (strictly roadDistance >= 7.8 && <= 13.5)
            const lampOff = 8.4 + hash2(rx, rz, side * 3 + 2) * 0.8;
            const lx = rx + px * side * lampOff;
            const lz = rz + pz * side * lampOff;
            const lampRd = roadDistance(lx, lz);
            const lampY = terrainHeight(lx, lz);

            if (
              lampRd >= 7.8 &&
              lampRd <= 13.5 &&
              lampY > SEA_LEVEL + 0.5 &&
              !insideVenue(lx, lz, 4) &&
              !lampGrid.hasNear(lx, lz, lampSpacing)
            ) {
              lampGrid.add(lx, lz);
              const yaw = Math.atan2(-px * side, -pz * side);
              dummy.position.set(lx, lampY - 0.08, lz);
              dummy.rotation.set(0, yaw, 0);
              dummy.scale.setScalar(town.style === 'colonial' ? 0.94 : 1.04);
              dummy.updateMatrix();
              lampMatrices.push(dummy.matrix.clone());

              const isColonial = town.style === 'colonial';
              lampPoleColors.push(new THREE.Color(isColonial ? 0xd8dce0 : 0xf0f4f8));
              lampLanternColors.push(new THREE.Color(isColonial ? 0xffcf7a : 0xfff3d4));
            }

            // Skip sidewalk furniture on rural dirt roads
            if (surface !== 'dirt') {
              const rFurn = hash2(rx, rz, side * 11 + 5);

              // 2. Park / Sidewalk Benches (strictly roadDistance >= 8.2)
              if (rFurn < (urban ? 0.42 : 0.2)) {
                const bxPos = rx + px * side * 9.0;
                const bzPos = rz + pz * side * 9.0;
                const bRd = roadDistance(bxPos, bzPos);
                const bY = terrainHeight(bxPos, bzPos);
                if (
                  bRd >= 8.2 &&
                  bRd <= 13.5 &&
                  bY > SEA_LEVEL + 0.5 &&
                  !insideVenue(bxPos, bzPos, 4) &&
                  !lampGrid.hasNear(bxPos, bzPos, 3.0) &&
                  !furnitureGrid.hasNear(bxPos, bzPos, benchSpacing)
                ) {
                  furnitureGrid.add(bxPos, bzPos);
                  const yaw = Math.atan2(-px * side, -pz * side);
                  dummy.position.set(bxPos, bY - 0.05, bzPos);
                  dummy.rotation.set(0, yaw, 0);
                  dummy.scale.setScalar(1);
                  dummy.updateMatrix();
                  benchMatrices.push(dummy.matrix.clone());
                }
              } else if (rFurn < (urban ? 0.7 : 0.35)) {
                // 3. Municipal Recycling Bins (strictly roadDistance >= 8.2)
                const binX = rx + px * side * 8.6;
                const binZ = rz + pz * side * 8.6;
                const binRd = roadDistance(binX, binZ);
                const binY = terrainHeight(binX, binZ);
                if (
                  binRd >= 8.2 &&
                  binRd <= 13.5 &&
                  binY > SEA_LEVEL + 0.5 &&
                  !insideVenue(binX, binZ, 4) &&
                  !lampGrid.hasNear(binX, binZ, 2.2) &&
                  !furnitureGrid.hasNear(binX, binZ, binSpacing)
                ) {
                  furnitureGrid.add(binX, binZ);
                  const yaw = Math.atan2(-px * side, -pz * side);
                  dummy.position.set(binX, binY - 0.04, binZ);
                  dummy.rotation.set(0, yaw, 0);
                  dummy.scale.setScalar(1);
                  dummy.updateMatrix();
                  binMatrices.push(dummy.matrix.clone());
                  const colIdx = Math.floor(hash2(binX, binZ, 19) * binPalette.length);
                  binColors.push(new THREE.Color(binPalette[colIdx]));
                }
              } else if (urban && rFurn < 0.88) {
                // 4. Cast-iron Fire Hydrants (strictly roadDistance >= 8.2)
                const hx = rx + px * side * 8.45;
                const hz = rz + pz * side * 8.45;
                const hRd = roadDistance(hx, hz);
                const hY = terrainHeight(hx, hz);
                if (
                  hRd >= 8.2 &&
                  hRd <= 13.5 &&
                  hY > SEA_LEVEL + 0.5 &&
                  !insideVenue(hx, hz, 4) &&
                  !lampGrid.hasNear(hx, hz, 2.2) &&
                  !furnitureGrid.hasNear(hx, hz, hydrantSpacing)
                ) {
                  furnitureGrid.add(hx, hz);
                  const yaw = Math.atan2(-px * side, -pz * side);
                  dummy.position.set(hx, hY - 0.04, hz);
                  dummy.rotation.set(0, yaw, 0);
                  dummy.scale.setScalar(1);
                  dummy.updateMatrix();
                  hydrantMatrices.push(dummy.matrix.clone());
                }
              }
            }

            // 5. Wind-animated Urban Street Trees / Coastal Palms (strictly roadDistance >= 9.0)
            const treeOff = 9.8 + hash2(rx, rz, side * 17 + 9) * 2.6;
            const tx = rx + px * side * treeOff;
            const tz = rz + pz * side * treeOff;
            const tRd = roadDistance(tx, tz);
            const tY = terrainHeight(tx, tz);

            if (
              tRd >= 9.0 &&
              tRd <= 15.5 &&
              tY > SEA_LEVEL + 0.5 &&
              !insideVenue(tx, tz, 6) &&
              !lampGrid.hasNear(tx, tz, 4.2) &&
              !treeGrid.hasNear(tx, tz, treeSpacing)
            ) {
              treeGrid.add(tx, tz);
              const yaw = hash2(tx, tz, 23) * Math.PI * 2;
              const scale = 0.82 + hash2(tx, tz, 29) * 0.42;
              dummy.position.set(tx, tY - 0.14, tz);
              dummy.rotation.set(0, yaw, 0);
              dummy.scale.setScalar(scale);
              dummy.updateMatrix();

              const reg = regionAt(tx, tz);
              if (reg === 'costa' || reg === 'amazonia' || reg === 'galapagos') {
                palmMatrices.push(dummy.matrix.clone());
                const pIdx = Math.floor(hash2(tx, tz, 31) * palmPalette.length);
                palmColors.push(new THREE.Color(palmPalette[pIdx]));
              } else {
                sierraTreeMatrices.push(dummy.matrix.clone());
                const rCol = hash2(tx, tz, 37);
                const cIdx = rCol > 0.84 ? 4 : Math.floor(rCol * 4.75);
                sierraCanopyColors.push(new THREE.Color(sierraFoliagePalette[Math.min(cIdx, 4)]));
              }
            }
          }
        }
      }
    }
  }

  /**
   * Updates street lamp night glow, wet-weather material sheen, and GPU wind foliage sway.
   * Zero per-frame heap allocations.
   */
  update(dt: number, elapsed: number, nightFactor: number, raining: boolean): void {
    const clampedNight = Math.min(1, Math.max(0, nightFactor));
    const lerpRate = Math.min(1, Math.max(0, dt) * 4.5);

    // Smoothly ramp street lamp emissive glow at night
    const targetGlow = 0.08 + clampedNight * (raining ? 2.85 : 2.45);
    this.currentNightGlow += (targetGlow - this.currentNightGlow) * lerpRate;
    this.lanternMat.emissiveIntensity = this.currentNightGlow;

    // Wet sheen on metal & road paint during rain
    this.poleMat.roughness = raining ? 0.24 : 0.42;
    this.crosswalkMat.roughness = raining ? 0.34 : 0.78;
    this.furnitureMat.roughness = raining ? 0.36 : 0.62;

    // Gentle wind sway (stronger gusts while raining)
    const targetWind = raining ? 2.05 : 1.0;
    this.currentWindStrength += (targetWind - this.currentWindStrength) * Math.min(1, Math.max(0, dt) * 2.5);
    this.windUniforms.uTime.value = elapsed;
    this.windUniforms.uWindStrength.value = this.currentWindStrength;
  }

  getPropCount(): number {
    return this.propCount;
  }

  dispose(): void {
    for (let i = 0; i < this.meshes.length; i++) {
      this.meshes[i].dispose();
    }
    for (let i = 0; i < this.geometries.length; i++) {
      this.geometries[i].dispose();
    }
    for (let i = 0; i < this.materials.length; i++) {
      this.materials[i].dispose();
    }
    this.meshes.length = 0;
    this.geometries.length = 0;
    this.materials.length = 0;
    this.propCount = 0;
    this.group.removeFromParent();
  }
}
