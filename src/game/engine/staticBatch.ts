import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Marca un objeto (y todo lo que cuelga de él) para que `batchStaticMeshes` no lo toque. */
export function markDynamic<T extends THREE.Object3D>(obj: T): T {
  obj.userData.dynamic = true;
  return obj;
}

const DEFAULT_ON_BEFORE_RENDER = THREE.Object3D.prototype.onBeforeRender;

function canBatch(o: THREE.Object3D): o is THREE.Mesh {
  const m = o as THREE.Mesh;
  if (!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh || (m as THREE.InstancedMesh).isInstancedMesh) return false;
  if (Array.isArray(m.material) || !m.material) return false;
  const g = m.geometry;
  if (!g?.attributes.position || Object.keys(g.morphAttributes).length > 0) return false;
  if (m.onBeforeRender !== DEFAULT_ON_BEFORE_RENDER) return false;
  if (m.material.vertexColors) return false;
  return true;
}

/** Copia la geometría a coordenadas de `root`, sin índice, con sólo position/normal/uv. */
function bakeGeometry(mesh: THREE.Mesh, toRoot: THREE.Matrix4): THREE.BufferGeometry {
  const src = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', src.attributes.position.clone());
  if (src.attributes.normal) out.setAttribute('normal', src.attributes.normal.clone());
  else {
    out.computeVertexNormals();
  }
  const count = src.attributes.position.count;
  out.setAttribute(
    'uv',
    src.attributes.uv ? src.attributes.uv.clone() : new THREE.BufferAttribute(new Float32Array(count * 2), 2),
  );
  const m = new THREE.Matrix4().multiplyMatrices(toRoot, mesh.matrixWorld);
  out.applyMatrix4(m);
  if (m.determinant() < 0) {
    // Una escala negativa invierte el orden de los vértices: lo devolvemos para no voltear caras.
    for (const name of ['position', 'normal', 'uv'] as const) {
      const a = out.attributes[name] as THREE.BufferAttribute;
      const s = a.itemSize;
      const arr = a.array as Float32Array;
      for (let t = 0; t + 2 < a.count; t += 3) {
        for (let k = 0; k < s; k++) {
          const i1 = (t + 1) * s + k;
          const i2 = (t + 2) * s + k;
          const tmp = arr[i1];
          arr[i1] = arr[i2];
          arr[i2] = tmp;
        }
      }
    }
  }
  if (src !== mesh.geometry) src.dispose();
  return out;
}

/**
 * Junta las mallas estáticas de `root` en una sola malla por material (y por modo de sombra).
 * Cientos de cajitas pasan a ser unas pocas llamadas de dibujo. Lo que cuelga de un objeto
 * marcado con `markDynamic` se deja intacto para que su animación siga funcionando.
 * Devuelve cuántas mallas se eliminaron.
 */
export function batchStaticMeshes(root: THREE.Object3D, minPerBucket = 2): number {
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map<string, THREE.Mesh[]>();

  const visit = (o: THREE.Object3D): void => {
    if (o !== root && (o.userData.dynamic || !o.visible)) return;
    if (o !== root && canBatch(o)) {
      const mat = o.material as THREE.Material;
      const key = `${mat.uuid}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}|${o.renderOrder}|${o.frustumCulled ? 1 : 0}`;
      let list = buckets.get(key);
      if (!list) buckets.set(key, (list = []));
      list.push(o);
    }
    for (const c of o.children) visit(c);
  };
  visit(root);

  let removed = 0;
  for (const list of buckets.values()) {
    if (list.length < minPerBucket) continue;
    const geos = list.map((m) => bakeGeometry(m, toRoot));
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    merged.computeBoundingSphere();
    const first = list[0];
    const batched = new THREE.Mesh(merged, first.material);
    batched.name = `Batched_${(first.material as THREE.Material).name || first.name || 'mesh'}`;
    batched.castShadow = first.castShadow;
    batched.receiveShadow = first.receiveShadow;
    batched.renderOrder = first.renderOrder;
    batched.frustumCulled = first.frustumCulled;
    for (const m of list) m.removeFromParent();
    root.add(batched);
    removed += list.length - 1;
  }
  return removed;
}
