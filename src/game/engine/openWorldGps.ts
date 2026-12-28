import * as THREE from 'three';

/**
 * 3D GPS guidance for open-world gigs & waypoints:
 * - Floating directional arrow above the player/vehicle
 * - Tall glowing beacon pillar at the target destination
 * - Ground breadcrumb dots leading toward the destination
 */
export class OpenWorldGps {
  readonly group = new THREE.Group();
  private arrow: THREE.Group;
  private beacon: THREE.Group;
  private dots: THREE.InstancedMesh;
  private dotMat: THREE.MeshBasicMaterial;
  private dummy = new THREE.Object3D();
  private active = false;
  private tx = 0;
  private tz = 0;

  constructor() {
    this.group.name = 'OpenWorldGps';

    // Floating 3D chevron arrow above player
    this.arrow = new THREE.Group();
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.1, 6), arrowMat);
    cone.rotation.x = Math.PI / 2;
    cone.position.z = 0.45;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.75), arrowMat);
    shaft.position.z = -0.2;
    this.arrow.add(cone, shaft);
    this.arrow.visible = false;

    // Destination vertical light beam + pulsing ring
    this.beacon = new THREE.Group();
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, 65, 12, 1, true), beamMat);
    beam.position.y = 32.5;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.6, 20),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.25;
    this.beacon.add(beam, ring);
    this.beacon.visible = false;

    // 10 glowing GPS breadcrumbs along the direction vector
    this.dotMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    });
    const dotGeo = new THREE.CircleGeometry(0.55, 8);
    dotGeo.rotateX(-Math.PI / 2);
    this.dots = new THREE.InstancedMesh(dotGeo, this.dotMat, 10);
    this.dots.frustumCulled = false;
    this.dots.visible = false;

    this.group.add(this.arrow, this.beacon, this.dots);
  }

  setTarget(tx: number, tz: number, colorHex = 0x10b981): void {
    this.active = true;
    this.tx = tx;
    this.tz = tz;
    this.dotMat.color.setHex(colorHex);
    this.arrow.visible = true;
    this.beacon.visible = true;
    this.dots.visible = true;
  }

  clear(): void {
    this.active = false;
    this.arrow.visible = false;
    this.beacon.visible = false;
    this.dots.visible = false;
  }

  update(
    px: number,
    py: number,
    pz: number,
    elapsed: number,
    groundY: (x: number, z: number) => number,
  ): void {
    if (!this.active) return;
    const dx = this.tx - px;
    const dz = this.tz - pz;
    const dist = Math.hypot(dx, dz) || 1;
    const yaw = Math.atan2(dx, dz);

    // Float arrow cleanly above player/vehicle
    this.arrow.position.set(px, py + 3.45 + Math.sin(elapsed * 4.5) * 0.14, pz);
    this.arrow.rotation.y = yaw;

    // Position destination beacon on ground
    const by = groundY(this.tx, this.tz);
    this.beacon.position.set(this.tx, by, this.tz);
    const pulse = 1 + Math.sin(elapsed * 5) * 0.12;
    this.beacon.scale.set(pulse, 1, pulse);

    // Place 10 breadcrumb dots ahead toward the target
    const ux = dx / dist;
    const uz = dz / dist;
    const step = Math.min(14, Math.max(5, dist / 12));
    for (let i = 0; i < 10; i++) {
      const d = (i + 1) * step;
      if (d > dist - 4) {
        this.dummy.scale.setScalar(0.001);
        this.dummy.position.set(px, py - 10, pz);
      } else {
        const gx = px + ux * d;
        const gz = pz + uz * d;
        this.dummy.position.set(gx, groundY(gx, gz) + 0.22, gz);
        const s = 0.75 + 0.25 * Math.sin(elapsed * 6 - i * 0.7);
        this.dummy.scale.setScalar(s);
      }
      this.dummy.updateMatrix();
      this.dots.setMatrixAt(i, this.dummy.matrix);
    }
    this.dots.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      }
    });
    this.group.removeFromParent();
  }
}
