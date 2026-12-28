import * as THREE from 'three';
import { WORLD_VENUES } from './openWorldLayout';

export type StallKind = 'food' | 'workshop';

export interface StreetStall {
  id: string;
  kind: StallKind;
  name: string;
  dishOrService: string;
  cost: number;
  x: number;
  z: number;
}

/**
 * All street stalls & workshops are placed safely on plazas/sidewalks,
 * NEVER in the middle of any road (roadDistance >= 9m verified by tests).
 */
export const STREET_STALLS: readonly StreetStall[] = [
  { id: 'quito_hornado', kind: 'food', name: 'Hueca Don Segundo', dishOrService: 'Hornado con Llapingacho', cost: 8, x: -16, z: 22 },
  { id: 'quito_taller', kind: 'workshop', name: 'Taller Mecánico El Chulla', dishOrService: 'Reparar y Pintar Vehículo', cost: 15, x: -66, z: 22 },
  { id: 'basilica_espumilla', kind: 'food', name: 'Espumillas La Basílica', dishOrService: 'Espumilla de Guayaba', cost: 5, x: 145, z: -18 },
  { id: 'gye_encebollado', kind: 'food', name: 'Picantería El Guayas', dishOrService: 'Encebollado Mixto + Chifle', cost: 8, x: -620, z: 985 },
  { id: 'gye_taller', kind: 'workshop', name: 'Mecánica Puerto Principal', dishOrService: 'Reparar y Pintar Vehículo', cost: 15, x: -512, z: 916 },
  { id: 'cuenca_mote', kind: 'food', name: 'Agachaditos del Parque', dishOrService: 'Mote Pillo y Hornado', cost: 8, x: -24, z: 1278 },
  { id: 'banos_melcocha', kind: 'food', name: 'Dulces de Baños', dishOrService: 'Melcocha y Jugo de Caña', cost: 6, x: 205, z: 956 },
  { id: 'lago_maito', kind: 'food', name: 'Comedor Amazónico', dishOrService: 'Maito de Tilapia y Guayusa', cost: 8, x: 622, z: -104 },
  { id: 'galapagos_jugos', kind: 'food', name: 'Quiosco Puerto Ayora', dishOrService: 'Batido Insular Energético', cost: 8, x: -1425, z: 325 },
];

/**
 * Physical 3D Ecuadorian street food stalls ("huecas"), neighborhood workshops,
 * and batched night-time street lanterns + glowing window halos (zero PointLights!).
 */
export class OpenWorldStallsAndLights {
  readonly group = new THREE.Group();
  private nightGlows: THREE.InstancedMesh;
  private glowMat: THREE.MeshBasicMaterial;
  private stallMeshes: THREE.Group[] = [];

  constructor(groundY: (x: number, z: number) => number) {
    this.group.name = 'OpenWorldStallsAndLights';

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b3516, roughness: 0.85, metalness: 0.05 });
    const foodAwning = new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.65, metalness: 0.08 });
    const shopAwning = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45, metalness: 0.35 });
    const counterMat = new THREE.MeshStandardMaterial({ color: 0xf5ebd6, roughness: 0.55, metalness: 0.1 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.65 });

    const glowPositions: THREE.Vector3[] = [];

    for (const stall of STREET_STALLS) {
      const y = groundY(stall.x, stall.z);
      const g = new THREE.Group();
      g.position.set(stall.x, y, stall.z);

      const counter = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.05, 1.3), counterMat);
      counter.position.y = 0.52;
      g.add(counter);

      for (const sx of [-1.25, 1.25]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.5, 0.12), woodMat);
        post.position.set(sx, 1.25, -0.5);
        g.add(post);
      }

      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 0.16, 1.9),
        stall.kind === 'food' ? foodAwning : shopAwning,
      );
      roof.position.set(0, 2.55, 0);
      roof.rotation.x = 0.12;
      g.add(roof);

      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.42, 0.12),
        new THREE.MeshBasicMaterial({ color: stall.kind === 'food' ? 0xfacc15 : 0x38bdf8 }),
      );
      sign.position.set(0, 2.9, 0.6);
      g.add(sign);

      this.group.add(g);
      this.stallMeshes.push(g);
      glowPositions.push(new THREE.Vector3(stall.x, y + 2.4, stall.z + 0.5));
    }

    // Batched colonial street lanterns around major Ecuadorian venues (zero extra lights!)
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 4.2, 6);
    const lanternPositions: THREE.Vector3[] = [];
    for (const v of WORLD_VENUES) {
      for (const [ox, oz] of [
        [-14, 18],
        [14, 18],
        [-14, -10],
        [14, -10],
      ]) {
        const lx = v.x + ox;
        const lz = v.z + oz;
        const ly = groundY(lx, lz);
        lanternPositions.push(new THREE.Vector3(lx, ly, lz));
        glowPositions.push(new THREE.Vector3(lx, ly + 4.35, lz));
      }
    }

    const poles = new THREE.InstancedMesh(poleGeo, poleMat, lanternPositions.length);
    const dummy = new THREE.Object3D();
    lanternPositions.forEach((p, i) => {
      dummy.position.set(p.x, p.y + 2.1, p.z);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);
    });
    poles.computeBoundingSphere();
    this.group.add(poles);

    // Warm golden night halos for lanterns & stalls (single InstancedMesh draw call!)
    this.glowMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const glowGeo = new THREE.SphereGeometry(0.95, 8, 6);
    this.nightGlows = new THREE.InstancedMesh(glowGeo, this.glowMat, glowPositions.length);
    glowPositions.forEach((p, i) => {
      dummy.position.copy(p);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      this.nightGlows.setMatrixAt(i, dummy.matrix);
    });
    this.nightGlows.computeBoundingSphere();
    this.nightGlows.visible = false;
    this.group.add(this.nightGlows);
  }

  setNightFactor(night: number): void {
    const alpha = Math.max(0, (night - 0.3) / 0.7) * 0.52;
    this.nightGlows.visible = alpha > 0.02;
    this.glowMat.opacity = alpha;
  }

  findNearbyStall(px: number, pz: number): StreetStall | null {
    let best: StreetStall | null = null;
    let bestD = 5.2;
    for (const stall of STREET_STALLS) {
      const d = Math.hypot(stall.x - px, stall.z - pz);
      if (d < bestD) {
        bestD = d;
        best = stall;
      }
    }
    return best;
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
    this.stallMeshes = [];
    this.group.removeFromParent();
  }
}
