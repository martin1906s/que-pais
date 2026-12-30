import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { markSharedMaterial } from './assetCache';
import { getRockPbrTextures } from './pbrProceduralTextures';

const RINGS = 24;
const SIDES = 48;

/**
 * Builds an organically sculpted Andean stratovolcano (Cotopaxi / Pichincha) with
 * multi-harmonic rocky gullies, realistic glacial snowline, UVs, and vertex normals.
 */
const cone = (
  x: number,
  z: number,
  radius: number,
  height: number,
  crater: number,
  snowLine: number,
  seed: number,
): THREE.BufferGeometry => {
  const geo = new THREE.CylinderGeometry(1, 1, 1, SIDES, RINGS, true);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uvs = new Float32Array(pos.count * 2);
  const colors = new Float32Array(pos.count * 3);
  const foot = new THREE.Color(0x526b5c);
  const paramo = new THREE.Color(0x7c7b63);
  const rock = new THREE.Color(0x5b6472);
  const ice = new THREE.Color(0xdbe8f6);
  const snow = new THREE.Color(0xf6fafe);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const k = pos.getY(i) + 0.5;
    const a = Math.atan2(pos.getX(i), pos.getZ(i));
    // Sculpted volcanic ridges & erosional ravines
    const ridge =
      1 +
      0.075 * Math.sin(a * 7 + seed + k * 1.4) +
      0.045 * Math.sin(a * 13 + seed * 2 - k * 2.1) +
      0.025 * Math.cos(a * 23 + seed * 3 + k * 3.2);
    const r = (crater + (radius - crater) * Math.pow(1 - k, 1.55)) * ridge;
    const wx = x + Math.sin(a) * r;
    const wy = k * height - 12;
    const wz = z + Math.cos(a) * r;
    pos.setXYZ(i, wx, wy, wz);
    uvs[i * 2] = (a / (Math.PI * 2) + 0.5) * 18;
    uvs[i * 2 + 1] = k * 12;

    const line =
      snowLine +
      0.08 * Math.sin(a * 9 + seed) +
      0.045 * Math.sin(a * 17 + seed * 1.7) +
      0.025 * Math.cos(a * 29 - seed);
    if (k > line + 0.04) {
      tmp.copy(ice).lerp(snow, Math.min(1, (k - line) / 0.16));
    } else if (k > line - 0.03) {
      tmp.copy(rock).lerp(ice, (k - (line - 0.03)) / 0.07);
    } else if (k > 0.28) {
      tmp.copy(paramo).lerp(rock, Math.min(1, (k - 0.28) / Math.max(0.1, line - 0.28)));
    } else {
      tmp.copy(foot).lerp(paramo, k / 0.28);
    }
    const crevice = 0.88 + 0.14 * Math.sin(a * 13 + seed * 2 - k * 2.1);
    tmp.multiplyScalar(crevice);
    colors.set([tmp.r, tmp.g, tmp.b], i * 3);
  }

  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
};

let volcanoMaterial: THREE.MeshStandardMaterial | null = null;

function getVolcanoMaterial(): THREE.MeshStandardMaterial {
  if (volcanoMaterial) return volcanoMaterial;
  const rockPbr = getRockPbrTextures();
  volcanoMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.04,
    fog: false,
    side: THREE.DoubleSide,
    ...(rockPbr
      ? {
          normalMap: rockPbr.normalMap,
          normalScale: new THREE.Vector2(1.15, 1.15),
          roughnessMap: rockPbr.roughnessMap,
        }
      : {}),
  });
  markSharedMaterial(volcanoMaterial);
  return volcanoMaterial;
}

export function createVolcanoes(): THREE.Mesh {
  const parts = [
    cone(520, -940, 360, 235, 34, 0.58, 1),
    cone(-940, -520, 400, 220, 80, 0.61, 4),
  ];
  const geo = mergeGeometries(parts, false)!;
  for (const part of parts) part.dispose();
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, getVolcanoMaterial());
  mesh.frustumCulled = false;
  return mesh;
}
