import * as THREE from 'three';
import type { Particle, Projectile } from './engineTypes';

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export interface FloatingTextItem {
  sprite: THREE.Sprite;
  vy: number;
  life: number;
  maxLife: number;
}

export function createProjectilePool(scene: THREE.Scene, count = 14): Projectile[] {
  const list: Projectile[] = [];
  const geo = new THREE.OctahedronGeometry(0.3, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xd62828,
    emissiveIntensity: 0.75,
    roughness: 0.3,
  });
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    scene.add(mesh);
    list.push({
      active: false,
      mesh,
      x: 0,
      y: 1.2,
      z: 0,
      vx: 0,
      vz: 0,
      life: 0,
    });
  }
  return list;
}

export function createParticlePool(
  scene: THREE.Scene,
  particles: Particle[],
  capacity = 76,
): THREE.InstancedMesh {
  const geo = new THREE.OctahedronGeometry(0.16, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
  const inst = new THREE.InstancedMesh(geo, mat, capacity);
  inst.frustumCulled = false;
  for (let i = 0; i < capacity; i++) {
    _dummy.position.set(0, -100, 0);
    _dummy.scale.setScalar(0.001);
    _dummy.updateMatrix();
    inst.setMatrixAt(i, _dummy.matrix);
    inst.setColorAt(i, _color.setHex(0xf4c430));
    particles.push({
      active: false,
      x: 0,
      y: -100,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.4,
      scale: 1,
      colorHex: 0xf4c430,
    });
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  scene.add(inst);
  return inst;
}

export function spawnParticleBurstInPool(
  particles: Particle[],
  cursor: number,
  x: number,
  y: number,
  z: number,
  count: number,
  colors: number[],
  speedBase = 4.5,
): number {
  let nextCursor = cursor;
  for (let i = 0; i < count; i++) {
    const p = particles[nextCursor];
    nextCursor = (nextCursor + 1) % particles.length;
    const ang = Math.random() * Math.PI * 2;
    const spd = speedBase * (0.45 + Math.random() * 0.85);
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = Math.cos(ang) * spd;
    p.vy = 2.6 + Math.random() * 3.8;
    p.vz = Math.sin(ang) * spd;
    p.maxLife = 0.32 + Math.random() * 0.28;
    p.life = p.maxLife;
    p.scale = 0.7 + Math.random() * 0.85;
    p.colorHex = colors[i % colors.length];
  }
  return nextCursor;
}

export function stepParticlePool(
  particles: Particle[],
  instanced: THREE.InstancedMesh,
  dt: number,
  elapsed: number,
): void {
  let anyChanged = false;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (!p.active) continue;
    anyChanged = true;
    p.life -= dt;
    if (p.life <= 0) {
      p.active = false;
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      instanced.setMatrixAt(i, _dummy.matrix);
      continue;
    }
    p.vy -= 14.5 * dt;
    p.x += p.vx * dt;
    p.y = Math.max(0.08, p.y + p.vy * dt);
    p.z += p.vz * dt;
    const ratio = p.life / p.maxLife;
    _dummy.position.set(p.x, p.y, p.z);
    _dummy.rotation.set(elapsed * 6 + i, elapsed * 4 + i, 0);
    _dummy.scale.setScalar(p.scale * ratio);
    _dummy.updateMatrix();
    instanced.setMatrixAt(i, _dummy.matrix);
    instanced.setColorAt(i, _color.setHex(p.colorHex));
  }
  if (anyChanged) {
    instanced.instanceMatrix.needsUpdate = true;
    if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
  }
}

export function spawnFloatingTextSprite(
  scene: THREE.Scene,
  items: FloatingTextItem[],
  x: number,
  y: number,
  z: number,
  text: string,
  colorHex = '#FACC15',
): void {
  if (typeof document === 'undefined') return;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 72;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  ctx.font = '900 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#09090b';
  ctx.strokeText(text, 128, 36);
  ctx.fillStyle = colorHex;
  ctx.fillText(text, 128, 36);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.position.set(x, y, z);
  sprite.scale.set(2.3, 0.65, 1);
  scene.add(sprite);
  items.push({ sprite, vy: 1.65, life: 0.95, maxLife: 0.95 });
  if (items.length > 14) {
    const old = items.shift();
    if (old) {
      scene.remove(old.sprite);
      old.sprite.material.map?.dispose();
      old.sprite.material.dispose();
    }
  }
}
