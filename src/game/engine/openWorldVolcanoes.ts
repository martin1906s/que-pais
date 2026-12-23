import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const RINGS = 9;
const SIDES = 30;

const cone = (x: number, z: number, radius: number, height: number, crater: number, snowLine: number, seed: number): THREE.BufferGeometry => {
  const geo = new THREE.CylinderGeometry(1, 1, 1, SIDES, RINGS, true);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const rock = new THREE.Color(0x6f89a3);
  const foot = new THREE.Color(0x8fabbd);
  const snow = new THREE.Color(0xf4f8fc);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const k = pos.getY(i) + 0.5;
    const a = Math.atan2(pos.getX(i), pos.getZ(i));
    const ridge = 1 + 0.06 * Math.sin(a * 7 + seed) + 0.04 * Math.sin(a * 13 + seed * 2);
    const r = (crater + (radius - crater) * Math.pow(1 - k, 1.6)) * ridge;
    pos.setXYZ(i, x + Math.sin(a) * r, k * height - 10, z + Math.cos(a) * r);
    const line = snowLine + 0.09 * Math.sin(a * 9 + seed) + 0.05 * Math.sin(a * 17);
    if (k > line) tmp.copy(snow);
    else tmp.copy(foot).lerp(rock, k / snowLine);
    tmp.multiplyScalar(0.9 + 0.1 * Math.sin(a + 0.8));
    colors.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  geo.deleteAttribute('uv');
  geo.deleteAttribute('normal');
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
};

export function createVolcanoes(): THREE.Mesh {
  const parts = [cone(520, -940, 360, 230, 34, 0.6, 1), cone(-940, -520, 400, 215, 80, 0.62, 4)];
  const geo = mergeGeometries(parts, false)!;
  for (const part of parts) part.dispose();
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  return mesh;
}
