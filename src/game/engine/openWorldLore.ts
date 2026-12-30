import * as THREE from 'three';
import { disposeOwnedObject } from './assetCache';
import {
  blockedByCasaMuseoWall,
  buildCasaTallerMuseo,
  isInsideCasaMuseo,
} from './casaMuseoMesh';
import {
  CASA_MUSEO_POS,
  CODERS_MONUMENT_POS,
  HISTORICAL_PLAQUES,
  type HistoricalPlaque,
} from './lorePlaquesData';
import { buildMonumentCoders, type CoderRig } from './monumentCodersMesh';

export {
  CASA_MUSEO_POS,
  CODERS_MONUMENT_POS,
  HISTORICAL_PLAQUES,
  type HistoricalPlaque,
};

/**
 * 1. Curated Historical Info Plaques across Ecuador (subtle glowing ground ring, zero clutter)
 * 2. Complete Enterable Casa Taller / Museo frente a la Basílica
 * 3. Easter Egg on the Carondelet Plaza Monument: 3 seated programmers with laptops on their laps.
 */
export class OpenWorldLoreAndCoders {
  readonly group = new THREE.Group();
  private plaqueRings: THREE.Mesh[] = [];
  private textures: THREE.Texture[] = [];
  private coders: CoderRig[] = [];
  private splineLapScreens: THREE.Mesh[] = [];
  private splineHeads: THREE.Object3D[] = [];
  private rockAuraRing: THREE.Mesh | null = null;
  private revealTimer = 0;
  private screenTex: THREE.CanvasTexture | null = null;
  private codeTex: THREE.CanvasTexture | null = null;

  constructor(groundY: (x: number, z: number) => number) {
    this.group.name = 'OpenWorldLoreAndCoders';

    const outerRingGeo = new THREE.RingGeometry(0.65, 0.92, 20);
    outerRingGeo.rotateX(-Math.PI / 2);
    const galleryRingGeo = new THREE.RingGeometry(0.36, 0.52, 20);
    galleryRingGeo.rotateX(-Math.PI / 2);
    for (const p of HISTORICAL_PLAQUES) {
      const isMuseum = p.id === 'lore_cuadro_taller' || p.id.startsWith('lore_obra_');
      const mat = new THREE.MeshBasicMaterial({
        color: isMuseum ? 0xfde68a : 0xfacc15,
        transparent: true,
        opacity: isMuseum ? 0.55 : 0.65,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(isMuseum ? galleryRingGeo : outerRingGeo, mat);
      ring.position.set(p.x, groundY(p.x, p.z) + (isMuseum ? 0.28 : 0.08), p.z);
      this.plaqueRings.push(ring);
      this.group.add(ring);
    }

    const house = buildCasaTallerMuseo(groundY, (tex) => {
      if (tex) this.textures.push(tex);
      return tex;
    });
    this.group.add(house);

    const codersBuild = buildMonumentCoders(groundY);
    this.coders = codersBuild.coders;
    this.rockAuraRing = codersBuild.rockAuraRing;
    this.screenTex = codersBuild.screenTex;
    this.codeTex = codersBuild.codeTex;
    this.textures.push(...codersBuild.textures);
    this.group.add(codersBuild.root);
  }

  isInsideCasaMuseo(x: number, z: number): boolean {
    return isInsideCasaMuseo(x, z);
  }

  blockedByCasaMuseoWall(x: number, z: number): boolean {
    return blockedByCasaMuseoWall(x, z);
  }

  isNearCoders(px: number, pz: number): boolean {
    return Math.hypot(px - CODERS_MONUMENT_POS.x, pz - CODERS_MONUMENT_POS.z) < 6.4;
  }

  findNearbyPlaque(px: number, pz: number): HistoricalPlaque | null {
    let closest: HistoricalPlaque | null = null;
    let bestDist = 6.5;
    for (const p of HISTORICAL_PLAQUES) {
      const d = Math.hypot(px - p.x, pz - p.z);
      if (d < bestDist) {
        bestDist = d;
        closest = p;
      }
    }
    return closest;
  }

  triggerCodersReveal(): boolean {
    if (this.revealTimer > 0.2) return false;
    this.revealTimer = 4.2;
    for (const c of this.coders) {
      if (this.screenTex) {
        c.screenMat.map = this.screenTex;
        c.screenMat.needsUpdate = true;
      }
    }
    for (const sc of this.splineLapScreens) {
      const mat = sc.material as THREE.MeshBasicMaterial;
      if (this.screenTex) {
        mat.map = this.screenTex;
        mat.needsUpdate = true;
      }
    }
    return true;
  }

  isCodersRevealing(): boolean {
    return this.revealTimer > 0;
  }

  update(dt: number, elapsed: number): void {
    if (dt <= 0) return;

    const pulse = 0.92 + Math.sin(elapsed * 2.8) * 0.08;
    for (const ring of this.plaqueRings) {
      ring.scale.setScalar(pulse);
    }

    if (this.rockAuraRing) {
      this.rockAuraRing.rotation.z = elapsed * 1.4;
      this.rockAuraRing.scale.setScalar(1 + Math.sin(elapsed * 4.2) * 0.12);
    }

    if (this.revealTimer > 0) {
      this.revealTimer = Math.max(0, this.revealTimer - dt);
      const active = this.revealTimer > 0.5;
      for (const c of this.coders) {
        c.head.rotation.x += ((active ? -0.14 : 0.28) - c.head.rotation.x) * Math.min(1, dt * 8);
        c.laptopPivot.rotation.y += ((active ? Math.PI : 0) - c.laptopPivot.rotation.y) * Math.min(1, dt * 7);
        c.laptopPivot.position.y += ((active ? 0.34 : 0.2) - c.laptopPivot.position.y) * Math.min(1, dt * 7);
      }
      for (const h of this.splineHeads) {
        h.rotation.x += ((active ? -0.22 : 0.18) - h.rotation.x) * Math.min(1, dt * 8);
      }
      for (const sc of this.splineLapScreens) {
        sc.rotation.y += ((active ? Math.PI : 0) - sc.rotation.y) * Math.min(1, dt * 7);
      }
      if (this.revealTimer <= 0) {
        for (const c of this.coders) {
          c.laptopPivot.rotation.y = 0;
          c.laptopPivot.position.y = 0.2;
          c.head.rotation.x = 0.28;
          if (this.codeTex) {
            c.screenMat.map = this.codeTex;
            c.screenMat.needsUpdate = true;
          }
        }
        for (const sc of this.splineLapScreens) {
          sc.rotation.y = 0;
          const mat = sc.material as THREE.MeshBasicMaterial;
          if (this.codeTex) {
            mat.map = this.codeTex;
            mat.needsUpdate = true;
          }
        }
        for (const h of this.splineHeads) h.rotation.x = 0.18;
      }
    } else {
      for (let i = 0; i < this.coders.length; i++) {
        const c = this.coders[i];
        c.leftArm.rotation.x = -0.92 + Math.sin(elapsed * 10 + i * 1.7) * 0.055;
        c.rightArm.rotation.x = -0.92 + Math.cos(elapsed * 11 + i * 2.1) * 0.055;
      }
    }
  }

  dispose(): void {
    this.screenTex?.dispose();
    this.codeTex?.dispose();
    for (const tex of this.textures) tex.dispose();
    this.textures = [];
    disposeOwnedObject(this.group);
    this.group.removeFromParent();
  }
}
