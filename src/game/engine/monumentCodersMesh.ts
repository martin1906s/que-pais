import * as THREE from 'three';
import type { CharacterLook } from '../types';
import { buildAnimatedCharacter, type AnimatedCharacterRig } from './characters';
import { CODERS_MONUMENT_POS } from './lorePlaquesData';

export interface CoderRig {
  root: THREE.Group;
  head: THREE.Object3D;
  laptopPivot: THREE.Group;
  screenMat: THREE.MeshBasicMaterial;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  charRig?: AnimatedCharacterRig;
}

export interface MonumentCodersBuild {
  root: THREE.Group;
  coders: CoderRig[];
  rockAuraRing: THREE.Mesh | null;
  screenTex: THREE.CanvasTexture | null;
  codeTex: THREE.CanvasTexture | null;
  textures: THREE.Texture[];
}

export function buildMonumentCoders(groundY: (x: number, z: number) => number): MonumentCodersBuild {
  class CodersBuilder {
    coders: CoderRig[] = [];
    rockAuraRing: THREE.Mesh | null = null;
    screenTex: THREE.CanvasTexture | null = null;
    codeTex: THREE.CanvasTexture | null = null;
    textures: THREE.Texture[] = [];
  makeScreenTexture(text: string, bg: string, fg: string): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 160;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 160);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 240, 144);
    ctx.fillStyle = fg;
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 82);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  public buildMonumentCoders(groundY: (x: number, z: number) => number): THREE.Group {
    const baseX = CODERS_MONUMENT_POS.x;
    const baseZ = CODERS_MONUMENT_POS.z;
    const baseY = groundY(baseX, baseZ);

    const monument = new THREE.Group();
    monument.name = 'Carondelet_Monument_Coders';
    // Sit directly on the existing Plaza Grande monument stone step (y + 0.54), facing Carondelet (-Z)
    monument.position.set(baseX, baseY + 0.54, baseZ);
    monument.rotation.y = Math.PI;

    this.codeTex = this.makeScreenTexture('{ code: 593 }', '#091526', '#38bdf8');
    this.screenTex = this.makeScreenTexture('PRÓXIMAMENTE', '#0f0720', '#facc15');

    const laptopChassis = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.24, metalness: 0.86 });
    const laptopDeck = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.3 });
    const laptopBezel = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.35, metalness: 0.2 });
    const keyGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });
    const studMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.92 });
    const copperHairMat = new THREE.MeshStandardMaterial({ color: 0xb8381d, roughness: 0.46, metalness: 0.12 });

    // Create a subtle contact shadow texture when running in browser
    const shadowTex = (() => {
      if (typeof document === 'undefined') return new THREE.CanvasTexture({} as HTMLCanvasElement);
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d')!;
      const rad = g.createRadialGradient(32, 32, 4, 32, 32, 30);
      rad.addColorStop(0, 'rgba(0,0,0,0.45)');
      rad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rad;
      g.fillRect(0, 0, 64, 64);
      const t = new THREE.CanvasTexture(c);
      this.textures.push(t);
      return t;
    })();

    const specs: Array<{
      x: number;
      look: CharacterLook;
      scaleX: number;
      scaleY: number;
      scaleZ: number;
      style: 'muscular' | 'rocker' | 'copper_black';
    }> = [
      // Left (from player's view facing the monument): athletic / muscular build ("medio musculoso")
      {
        x: 1.05,
        look: {
          coatColor: 0x1e293b,
          pantsColor: 0x0f172a,
          shirtColor: 0x334155,
          accentColor: 0x38bdf8,
          hatColor: 0x1e293b,
          hatStyle: 'none',
          hairStyle: 'short',
          hairColor: 0x181412,
          skinColor: 0xd49a72,
          outfitStyle: 'guayabera',
        },
        scaleX: 1.18,
        scaleY: 1.04,
        scaleZ: 1.12,
        style: 'muscular',
      },
      // Center: rock aura ("aura rockera") — black leather jacket, silver studs, long rock hair & violet aura
      {
        x: 0,
        look: {
          coatColor: 0x111318,
          pantsColor: 0x18181b,
          shirtColor: 0x1f2937,
          accentColor: 0xc026d3,
          hatColor: 0x111318,
          hatStyle: 'none',
          hairStyle: 'long',
          hairColor: 0x09090b,
          skinColor: 0xd9a47e,
          outfitStyle: 'jacket',
        },
        scaleX: 1.02,
        scaleY: 1.02,
        scaleZ: 1.02,
        style: 'rocker',
      },
      // Right (from player's view): two-tone copper-red & black dyed hair ("pintado el pelo medio cobrizo entre rojo y negro")
      {
        x: -1.05,
        look: {
          coatColor: 0x312e81,
          pantsColor: 0x1e293b,
          shirtColor: 0x0f172a,
          accentColor: 0xf97316,
          hatColor: 0x111115,
          hatStyle: 'none',
          hairStyle: 'short',
          hairColor: 0x111115,
          skinColor: 0xd69f78,
          outfitStyle: 'jacket',
        },
        scaleX: 1.0,
        scaleY: 1.01,
        scaleZ: 1.0,
        style: 'copper_black',
      },
    ];

    for (const sp of specs) {
      const coder = new THREE.Group();
      coder.position.set(sp.x, 0, 0);

      let headNode: THREE.Object3D;
      let leftArmNode: THREE.Object3D;
      let rightArmNode: THREE.Object3D;
      let charRig: AnimatedCharacterRig | undefined;

      if (typeof document !== 'undefined') {
        // Real sculpted 32-bone human character seated naturally on the monument step!
        const rig = buildAnimatedCharacter(sp.look, 'hero', shadowTex, 0.92);
        rig.shadowMesh.visible = false;
        rig.root.scale.set(0.92 * sp.scaleX, 0.92 * sp.scaleY, 0.92 * sp.scaleZ);
        // Keep pelvis at its natural bind-pose height (0.95) and shift root.y instead
        // so skinned bones NEVER stretch or distort!
        rig.root.position.set(0, -0.78, 0.04);
        rig.joints.spineLower.rotation.x = 0.06;
        rig.joints.spineMid.rotation.x = 0.05;
        // Seated legs hanging naturally off the step
        rig.joints.hipL.rotation.set(-Math.PI * 0.48, 0.06, -0.04);
        rig.joints.hipR.rotation.set(-Math.PI * 0.48, -0.06, 0.04);
        rig.joints.kneeL.rotation.x = Math.PI * 0.48;
        rig.joints.kneeR.rotation.x = Math.PI * 0.48;
        rig.joints.ankleL.rotation.x = 0.1;
        rig.joints.ankleR.rotation.x = 0.1;
        // Natural typing arm pose (shoulders forward, elbows bent comfortably toward laptop)
        rig.joints.shoulderL.rotation.set(-0.55, 0.16, -0.1);
        rig.joints.shoulderR.rotation.set(-0.55, -0.16, 0.1);
        rig.joints.elbowL.rotation.set(-0.92, 0, 0.14);
        rig.joints.elbowR.rotation.set(-0.92, 0, -0.14);
        rig.joints.wristL.rotation.set(0.22, 0, 0);
        rig.joints.wristR.rotation.set(0.22, 0, 0);
        rig.joints.head.rotation.x = 0.26;

        if (sp.style === 'rocker') {
          // Silver rocker jacket shoulder studs + glowing violet aura ring
          for (const sx of [-0.14, 0.14]) {
            for (let si = 0; si < 3; si++) {
              const stud = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.022, 6), studMat);
              stud.position.set(sx, 0.19, -0.02 + si * 0.032);
              rig.joints.chest.add(stud);
            }
          }
          const auraMat = new THREE.MeshBasicMaterial({
            color: 0xc026d3,
            transparent: true,
            opacity: 0.42,
            side: THREE.DoubleSide,
          });
          const aura = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.64, 28), auraMat);
          aura.rotation.x = -Math.PI / 2;
          aura.position.set(0, 0.03, 0.06);
          this.rockAuraRing = aura;
          coder.add(aura);
        } else if (sp.style === 'copper_black') {
          // Sculpted two-tone copper-red & black dyed hair strands on the head joint
          const streakOffsets: Array<[number, number, number, number, number]> = [
            [-0.032, 0.185, 0.035, -0.18, 0.22],
            [0.012, 0.195, 0.042, -0.12, -0.1],
            [0.048, 0.182, 0.028, -0.22, -0.32],
            [-0.055, 0.165, 0.012, -0.15, 0.35],
            [0.028, 0.178, -0.025, 0.14, -0.18],
          ];
          for (const [hx, hy, hz, rx, rz] of streakOffsets) {
            const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.062, 4, 8), copperHairMat);
            lock.position.set(hx, hy, hz);
            lock.rotation.set(rx, 0, rz);
            rig.joints.head.add(lock);
          }
        }

        coder.add(rig.root);
        headNode = rig.joints.head;
        leftArmNode = rig.joints.elbowL;
        rightArmNode = rig.joints.elbowR;
        charRig = rig;
      } else {
        // Lightweight headless fallback for bun test (no DOM canvas)
        headNode = new THREE.Group();
        leftArmNode = new THREE.Group();
        rightArmNode = new THREE.Group();
        coder.add(headNode, leftArmNode, rightArmNode);
      }

      // Ultra-detailed Brushed-Aluminum Ultrabook Laptop resting on their lap
      const laptopPivot = new THREE.Group();
      laptopPivot.position.set(0, 0.26, 0.34);
      const baseDeck = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.018, 0.26), laptopChassis);
      const keyboardWell = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.004, 0.12), laptopDeck);
      keyboardWell.position.set(0, 0.01, -0.02);
      const keyboardGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.1), keyGlowMat);
      keyboardGlow.rotation.x = -Math.PI / 2;
      keyboardGlow.position.set(0, 0.013, -0.02);
      const trackpad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.003, 0.068), laptopDeck);
      trackpad.position.set(0, 0.01, 0.08);
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 8), laptopDeck);
      hinge.rotation.z = Math.PI / 2;
      hinge.position.set(0, 0.012, 0.122);
      const lidGroup = new THREE.Group();
      lidGroup.position.set(0, 0.012, 0.122);
      lidGroup.rotation.x = 0.24;
      const topShell = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.014), laptopChassis);
      topShell.position.set(0, 0.12, 0);
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.365, 0.228, 0.004), laptopBezel);
      bezel.position.set(0, 0.12, -0.008);
      const logoDot = new THREE.Mesh(new THREE.CircleGeometry(0.022, 12), keyGlowMat);
      logoDot.position.set(0, 0.12, 0.008);
      const screenMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: this.codeTex ?? undefined,
      });
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.205), screenMat);
      screen.position.set(0, 0.12, -0.011);
      screen.rotation.y = Math.PI;
      lidGroup.add(topShell, bezel, logoDot, screen);
      laptopPivot.add(baseDeck, keyboardWell, keyboardGlow, trackpad, hinge, lidGroup);
      coder.add(laptopPivot);

      monument.add(coder);
      this.coders.push({ root: coder, head: headNode, laptopPivot, screenMat, leftArm: leftArmNode, rightArm: rightArmNode, charRig });
    }
    return monument;
    }
  }
  const b = new CodersBuilder();
  const root = b.buildMonumentCoders(groundY);
  return {
    root,
    coders: b.coders,
    rockAuraRing: b.rockAuraRing,
    screenTex: b.screenTex,
    codeTex: b.codeTex,
    textures: b.textures,
  };
}