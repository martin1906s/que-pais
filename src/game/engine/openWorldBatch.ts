import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BuildSteps } from './glbLandmarks';

const sharedColors = new Map<string, THREE.MeshStandardMaterial>();

interface Bucket {
  material: THREE.MeshStandardMaterial;
  baked: boolean;
  meshes: THREE.Mesh[];
}

const isPlain = (m: THREE.MeshStandardMaterial): boolean =>
  !m.map && !m.normalMap && !m.roughnessMap && !m.metalnessMap && !m.emissiveMap && !m.aoMap && !m.bumpMap && !m.alphaMap && !m.envMap &&
  !m.vertexColors && !m.alphaTest && !m.polygonOffset && m.depthWrite;

const canBatch = (mesh: THREE.Mesh): boolean => {
  if ((mesh as THREE.InstancedMesh).isInstancedMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh || mesh.children.length) return false;
  const material = mesh.material as THREE.MeshStandardMaterial;
  if (Array.isArray(material) || material.type !== 'MeshStandardMaterial' || material.transparent || !material.visible) return false;
  const position = mesh.geometry.getAttribute('position');
  return !!position && position.array instanceof Float32Array && !Object.keys(mesh.geometry.morphAttributes).length;
};

function collect(object: THREE.Object3D, out: THREE.Mesh[]): void {
  if (!object.visible || object.userData.dynamic || object.userData.noBatch) return;
  if ((object as THREE.Mesh).isMesh && canBatch(object as THREE.Mesh)) out.push(object as THREE.Mesh);
  for (const child of object.children) collect(child, out);
}

function colorMaterial(source: THREE.MeshStandardMaterial): { key: string; material: THREE.MeshStandardMaterial } {
  const roughness = Math.round(source.roughness * 4) / 4;
  const metalness = Math.round(source.metalness * 4) / 4;
  const key = `${source.side}:${source.flatShading}:${roughness}:${metalness}:${source.emissive.getHex()}:${source.emissiveIntensity}`;
  let material = sharedColors.get(key);
  if (!material) {
    material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      side: source.side,
      flatShading: source.flatShading,
      roughness,
      metalness,
      emissive: source.emissive,
      emissiveIntensity: source.emissiveIntensity,
    });
    material.userData.sharedAsset = true;
    sharedColors.set(key, material);
  }
  return { key, material };
}

function flipWinding(geometry: THREE.BufferGeometry): void {
  for (const attribute of Object.values(geometry.attributes) as THREE.BufferAttribute[]) {
    const { array, itemSize } = attribute;
    for (let v = 0; v + 2 < attribute.count; v += 3) {
      for (let c = 0; c < itemSize; c++) {
        const a = (v + 1) * itemSize + c;
        const b = (v + 2) * itemSize + c;
        const held = array[a];
        array[a] = array[b];
        array[b] = held;
      }
    }
  }
}

function flatten(mesh: THREE.Mesh, bucket: Bucket): THREE.BufferGeometry {
  const source = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
  const material = mesh.material as THREE.MeshStandardMaterial;
  const geometry = new THREE.BufferGeometry();
  const count = source.getAttribute('position').count;
  geometry.setAttribute('position', source.getAttribute('position').clone());
  const normal = source.getAttribute('normal');
  if (normal) geometry.setAttribute('normal', normal.clone());
  else geometry.computeVertexNormals();
  if (bucket.baked) {
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) material.color.toArray(colors, i * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  } else {
    geometry.setAttribute('uv', source.getAttribute('uv')?.clone() ?? new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    if (material.vertexColors) geometry.setAttribute('color', source.getAttribute('color').clone());
  }
  geometry.applyMatrix4(mesh.matrixWorld);
  if (mesh.matrixWorld.determinant() < 0) flipWinding(geometry);
  if (source !== mesh.geometry) source.dispose();
  return geometry;
}

export function* batchStatic(root: THREE.Object3D, objects: THREE.Object3D[]): BuildSteps<THREE.Object3D[]> {
  root.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  for (const object of objects) collect(object, meshes);
  const buckets = new Map<string, Bucket>();
  for (const mesh of meshes) {
    const source = mesh.material as THREE.MeshStandardMaterial;
    const baked = isPlain(source);
    const { key, material } = baked ? colorMaterial(source) : { key: source.uuid, material: source };
    let bucket = buckets.get(key);
    if (!bucket) buckets.set(key, (bucket = { material, baked, meshes: [] }));
    bucket.meshes.push(mesh);
  }
  yield 'work';
  const merged: THREE.Mesh[] = [];
  let work = 0;
  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) continue;
    const parts: THREE.BufferGeometry[] = [];
    for (const mesh of bucket.meshes) {
      parts.push(flatten(mesh, bucket));
      work += parts[parts.length - 1].getAttribute('position').count;
      if (work > 6000) {
        work = 0;
        yield 'work';
      }
    }
    const geometry = mergeGeometries(parts, false);
    for (const part of parts) part.dispose();
    if (!geometry) continue;
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, bucket.material);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    for (const original of bucket.meshes) original.removeFromParent();
    root.add(mesh);
    merged.push(mesh);
    yield 'work';
  }
  return [...objects.filter((o) => o.parent === root), ...merged];
}
