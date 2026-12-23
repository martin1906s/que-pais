import * as THREE from 'three';

const RINGS = 10;
const LIFE = 1.1;

export class WaterFx {
  private group = new THREE.Group();
  private geometry = new THREE.RingGeometry(0.82, 1, 28);
  private rings: { mesh: THREE.Mesh; material: THREE.MeshBasicMaterial; age: number }[] = [];
  private cursor = 0;

  constructor(scene: THREE.Scene) {
    for (let i = 0; i < RINGS; i++) {
      const material = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(this.geometry, material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.group.add(mesh);
      this.rings.push({ mesh, material, age: LIFE });
    }
    scene.add(this.group);
  }

  ripple(x: number, y: number, z: number): void {
    const ring = this.rings[this.cursor];
    this.cursor = (this.cursor + 1) % RINGS;
    ring.age = 0;
    ring.mesh.position.set(x, y + 0.04, z);
    ring.mesh.visible = true;
  }

  update(dt: number): void {
    for (const ring of this.rings) {
      if (!ring.mesh.visible) continue;
      ring.age += dt;
      if (ring.age >= LIFE) {
        ring.mesh.visible = false;
        continue;
      }
      const t = ring.age / LIFE;
      ring.mesh.scale.setScalar(0.35 + t * 1.4);
      ring.material.opacity = 0.65 * (1 - t);
    }
  }

  dispose(): void {
    for (const ring of this.rings) ring.material.dispose();
    this.geometry.dispose();
    this.group.removeFromParent();
  }
}
