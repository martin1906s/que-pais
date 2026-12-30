import * as THREE from 'three';
import { CASA_MUSEO_POS } from './lorePlaquesData';
import { batchStaticMeshes } from './staticBatch';

/** True when world (x, z) is inside the Casa Museo frente a la Basílica footprint. */
export function isInsideCasaMuseo(x: number, z: number): boolean {
  return Math.abs(x - CASA_MUSEO_POS.x) < 12.6 && Math.abs(z - CASA_MUSEO_POS.z) < 9.6;
}

/** True when world (x, z) hits the outer walls of the Casa Museo (leaving the wide 4.2m front doorway open!). */
export function blockedByCasaMuseoWall(x: number, z: number): boolean {
  const dx = x - CASA_MUSEO_POS.x;
  const dz = z - CASA_MUSEO_POS.z;
  const outerX = 12.5;
  const outerZ = 9.5;
  if (Math.abs(dx) > outerX || Math.abs(dz) > outerZ) return false;
  const innerX = 11.45;
  const innerZ = 8.45;
  if (dz < -innerZ && Math.abs(dx) < 2.0) return false;
  return Math.abs(dx) > innerX || Math.abs(dz) > innerZ;
}

export function buildCasaTallerMuseo(
  groundY: (x: number, z: number) => number,
  trackTexture: (tex: THREE.CanvasTexture | null) => THREE.CanvasTexture | null,
): THREE.Group {
  class CasaMuseoBuilder {
  makeTerracottaFloorTexture(): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#5c3a28';
    ctx.fillRect(0, 0, 256, 256);
    const tones = ['#b85d3b', '#a85032', '#c26843', '#9d4629', '#b25838'];
    const tile = 64;
    for (let gy = 0; gy < 4; gy++) {
      for (let gx = 0; gx < 4; gx++) {
        ctx.fillStyle = tones[(gx * 3 + gy * 5) % tones.length];
        ctx.fillRect(gx * tile + 2, gy * tile + 2, tile - 4, tile - 4);
        ctx.strokeStyle = 'rgba(255, 224, 194, 0.16)';
        ctx.lineWidth = 2;
        ctx.strokeRect(gx * tile + 4, gy * tile + 4, tile - 8, tile - 8);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(7, 5);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return trackTexture(tex);
  }

  makeClayRoofTexture(): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#a34a2d';
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 16) {
      const grad = ctx.createLinearGradient(x, 0, x + 16, 0);
      grad.addColorStop(0, '#7c321c');
      grad.addColorStop(0.45, '#be5c39');
      grad.addColorStop(0.75, '#a34a2d');
      grad.addColorStop(1, '#6c2915');
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, 16, 256);
    }
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = 'rgba(42, 16, 8, 0.34)';
      ctx.fillRect(0, y, 256, 4);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 3);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return trackTexture(tex);
  }

  makeMuseumSignTexture(): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#291a12';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, 480, 96);
    ctx.fillStyle = '#f8e7b5';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CASA TALLER · MUSEO', 256, 52);
    ctx.fillStyle = '#d4af37';
    ctx.font = '600 18px Georgia, serif';
    ctx.fillText('ARTE ECUATORIANO · FRENTE A LA BASÍLICA', 256, 90);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return trackTexture(tex);
  }

  makeArtworkTexture(
    kind: 'manos' | 'cotopaxi' | 'basilica' | 'galapagos' | 'chakana' | 'las_penas',
  ): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 192;
    const ctx = c.getContext('2d');
    if (!ctx) return null;

    if (kind === 'manos') {
      // 1. Manos de los Andes (cubist-indigenist tribute in terracotta, ochre, indigo & gold)
      const bg = ctx.createLinearGradient(0, 0, 256, 192);
      bg.addColorStop(0, '#1e2952');
      bg.addColorStop(0.55, '#7c3322');
      bg.addColorStop(1, '#c87d28');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 256, 192);

      // Angular cubist mountain facets
      const facets: [number[][], string][] = [
        [[[0, 192], [75, 78], [135, 192]], '#312e66'],
        [[[95, 192], [176, 62], [256, 192]], '#9a3c26'],
        [[[150, 192], [218, 96], [256, 192]], '#d98a2b'],
        [[[0, 120], [56, 48], [116, 108]], '#263462'],
      ];
      for (const [pts, col] of facets) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#140f0d';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      // Radiant Andean gold sun
      ctx.fillStyle = '#f5c542';
      ctx.beginPath();
      ctx.arc(128, 46, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1b1411';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Expressive angular raised hands (left & right)
      const drawHand = (cx: number, flip: number) => {
        ctx.save();
        ctx.translate(cx, 152);
        ctx.scale(flip, 1);
        // Forearm & palm
        ctx.fillStyle = '#d98a4a';
        ctx.strokeStyle = '#16110e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-24, 42);
        ctx.lineTo(-18, -14);
        ctx.lineTo(22, -24);
        ctx.lineTo(26, 42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Fingers reaching upward
        const fingers = [
          [-16, -14, -22, -56],
          [-6, -18, -8, -68],
          [4, -20, 6, -70],
          [14, -22, 20, -60],
        ];
        for (const [x0, y0, x1, y1] of fingers) {
          ctx.fillStyle = '#e49f5e';
          ctx.beginPath();
          ctx.moveTo(x0 - 4, y0);
          ctx.lineTo(x1 - 3, y1);
          ctx.lineTo(x1 + 5, y1);
          ctx.lineTo(x0 + 5, y0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      };
      drawHand(92, 1);
      drawHand(164, -1);
    } else if (kind === 'cotopaxi') {
      // 2. Atardecer sobre el Cotopaxi
      const sky = ctx.createLinearGradient(0, 0, 0, 128);
      sky.addColorStop(0, '#2e1d4e');
      sky.addColorStop(0.45, '#9d3c63');
      sky.addColorStop(0.8, '#e87d42');
      sky.addColorStop(1, '#fbd37c');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 256, 192);

      // Soft sunset clouds
      ctx.fillStyle = 'rgba(254, 215, 170, 0.35)';
      ctx.fillRect(16, 36, 86, 10);
      ctx.fillRect(154, 26, 84, 9);

      // Distant Andean ridge
      ctx.fillStyle = '#3b2449';
      ctx.beginPath();
      ctx.moveTo(0, 134);
      ctx.lineTo(52, 98);
      ctx.lineTo(128, 122);
      ctx.lineTo(205, 92);
      ctx.lineTo(256, 130);
      ctx.lineTo(256, 192);
      ctx.lineTo(0, 192);
      ctx.closePath();
      ctx.fill();

      // Cotopaxi volcano cone
      ctx.fillStyle = '#4a2b46';
      ctx.beginPath();
      ctx.moveTo(34, 146);
      ctx.lineTo(116, 42);
      ctx.lineTo(140, 42);
      ctx.lineTo(222, 146);
      ctx.closePath();
      ctx.fill();

      // Glowing rose-gold snowcap
      const snow = ctx.createLinearGradient(104, 42, 152, 98);
      snow.addColorStop(0, '#fff4e6');
      snow.addColorStop(0.6, '#fbcfe8');
      snow.addColorStop(1, '#f59e0b');
      ctx.fillStyle = snow;
      ctx.beginPath();
      ctx.moveTo(116, 42);
      ctx.lineTo(140, 42);
      ctx.lineTo(166, 88);
      ctx.lineTo(148, 82);
      ctx.lineTo(132, 96);
      ctx.lineTo(114, 80);
      ctx.lineTo(92, 90);
      ctx.closePath();
      ctx.fill();

      // Páramo foreground & highland lagoon reflection
      ctx.fillStyle = '#2d3a24';
      ctx.fillRect(0, 142, 256, 50);
      const lake = ctx.createLinearGradient(72, 150, 196, 184);
      lake.addColorStop(0, '#6d28d9');
      lake.addColorStop(0.5, '#f97316');
      lake.addColorStop(1, '#fde68a');
      ctx.fillStyle = lake;
      ctx.beginPath();
      ctx.ellipse(128, 168, 72, 15, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'basilica') {
      // 3. Torres de la Basílica (neogothic Quito skyline at dusk)
      const sky = ctx.createLinearGradient(0, 0, 0, 155);
      sky.addColorStop(0, '#0f172a');
      sky.addColorStop(0.45, '#1e3a8a');
      sky.addColorStop(0.78, '#c2410c');
      sky.addColorStop(1, '#fbbf24');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 256, 192);

      // Crescent moon & stars
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(212, 34, 9, 0, Math.PI * 2);
      ctx.fill();

      // Neogothic twin towers silhouette
      ctx.fillStyle = '#18181b';
      // Left tower + spire
      ctx.fillRect(74, 62, 34, 96);
      ctx.beginPath();
      ctx.moveTo(74, 62);
      ctx.lineTo(91, 14);
      ctx.lineTo(108, 62);
      ctx.closePath();
      ctx.fill();
      // Right tower + spire
      ctx.fillRect(148, 62, 34, 96);
      ctx.beginPath();
      ctx.moveTo(148, 62);
      ctx.lineTo(165, 14);
      ctx.lineTo(182, 62);
      ctx.closePath();
      ctx.fill();
      // Central nave & gable
      ctx.fillRect(104, 88, 48, 72);
      ctx.beginPath();
      ctx.moveTo(104, 88);
      ctx.lineTo(128, 58);
      ctx.lineTo(152, 88);
      ctx.closePath();
      ctx.fill();

      // Glowing rose window & lancet windows
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(128, 108, 11, 0, Math.PI * 2);
      ctx.fill();
      for (const wx of [87, 161]) {
        ctx.fillRect(wx, 76, 8, 22);
        ctx.fillRect(wx, 110, 8, 22);
      }

      // Quito colonial hillside houses with warm lights
      ctx.fillStyle = '#27201e';
      ctx.fillRect(0, 148, 256, 44);
      ctx.fillStyle = '#fb923c';
      for (let i = 0; i < 16; i++) {
        ctx.fillRect(8 + i * 16, 158 + (i % 3) * 8, 6, 6);
      }
    } else if (kind === 'galapagos') {
      // 4. Galápagos Turquesa
      const sky = ctx.createLinearGradient(0, 0, 0, 96);
      sky.addColorStop(0, '#0369a1');
      sky.addColorStop(0.65, '#f59e0b');
      sky.addColorStop(1, '#fef08a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 256, 96);

      // Golden Pacific sun
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(182, 74, 20, 0, Math.PI * 2);
      ctx.fill();

      // Turquoise lagoon sea
      const sea = ctx.createLinearGradient(0, 96, 0, 192);
      sea.addColorStop(0, '#0d9488');
      sea.addColorStop(0.45, '#14b8a6');
      sea.addColorStop(1, '#065f46');
      ctx.fillStyle = sea;
      ctx.fillRect(0, 96, 256, 96);

      // Shimmering sun reflection
      ctx.fillStyle = 'rgba(254, 240, 138, 0.5)';
      for (let y = 102; y < 166; y += 9) {
        const w = 44 - (y - 102) * 0.4;
        ctx.fillRect(182 - w / 2, y, w, 4);
      }

      // Dark volcanic basalt lava cliffs
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.moveTo(0, 192);
      ctx.lineTo(0, 114);
      ctx.lineTo(42, 108);
      ctx.lineTo(86, 138);
      ctx.lineTo(118, 192);
      ctx.closePath();
      ctx.fill();

      // Iconic marine sea turtle / iguana silhouette in turquoise cove
      ctx.fillStyle = '#042f2e';
      ctx.beginPath();
      ctx.ellipse(154, 152, 22, 13, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(178, 146, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(156, 134, 14, 5, -0.7, 0, Math.PI * 2);
      ctx.ellipse(152, 168, 14, 5, 0.7, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'chakana') {
      // 5. Chakana y Tejidos de Otavalo
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(0, 0, 256, 192);

      // Woven horizontal textile bands
      const bands = ['#b91c1c', '#d97706', '#0d9488', '#f5f0e1', '#7e22ce'];
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = bands[i % bands.length];
        ctx.fillRect(0, i * 10, 256, 6);
        ctx.fillRect(0, 186 - i * 10, 256, 6);
      }

      // Stepped Andean Cross (Chakana) centerpiece
      const drawSteppedCross = (cx: number, cy: number, unit: number, color: string) => {
        ctx.fillStyle = color;
        ctx.fillRect(cx - unit * 3, cy - unit, unit * 6, unit * 2);
        ctx.fillRect(cx - unit, cy - unit * 3, unit * 2, unit * 6);
        ctx.fillRect(cx - unit * 2, cy - unit * 2, unit * 4, unit * 4);
      };
      drawSteppedCross(128, 96, 18, '#facc15');
      drawSteppedCross(128, 96, 12, '#dc2626');
      drawSteppedCross(128, 96, 6, '#14b8a6');
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.arc(128, 96, 7, 0, Math.PI * 2);
      ctx.fill();

      // Side Otavalo geometric diamonds
      for (const dx of [38, 218]) {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(dx, 66);
        ctx.lineTo(dx + 22, 96);
        ctx.lineTo(dx, 126);
        ctx.lineTo(dx - 22, 96);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#0ea5e9';
        ctx.beginPath();
        ctx.moveTo(dx, 78);
        ctx.lineTo(dx + 12, 96);
        ctx.lineTo(dx, 114);
        ctx.lineTo(dx - 12, 96);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // 6. Las Peñas y el Río Guayas
      const sky = ctx.createLinearGradient(0, 0, 0, 120);
      sky.addColorStop(0, '#1d4ed8');
      sky.addColorStop(0.55, '#fb7185');
      sky.addColorStop(1, '#fde047');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 256, 126);

      // Cerro Santa Ana hillside
      ctx.fillStyle = '#166534';
      ctx.beginPath();
      ctx.moveTo(0, 134);
      ctx.lineTo(132, 34);
      ctx.lineTo(256, 134);
      ctx.closePath();
      ctx.fill();

      // White & blue lighthouse at summit
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(124, 14, 14, 30);
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(124, 22, 14, 6);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(131, 13, 6, 0, Math.PI * 2);
      ctx.fill();

      // Colorful stacked wooden Las Peñas houses
      const houseColors = ['#ef4444', '#06b6d4', '#facc15', '#ec4899', '#3b82f6', '#f97316', '#22c55e'];
      const houses = [
        [30, 102, 28, 28],
        [62, 92, 30, 38],
        [96, 74, 32, 56],
        [132, 68, 30, 62],
        [166, 86, 30, 44],
        [200, 102, 28, 28],
        [76, 60, 24, 26],
        [146, 52, 24, 26],
      ];
      houses.forEach(([hx, hy, hw, hh], i) => {
        ctx.fillStyle = houseColors[i % houseColors.length];
        ctx.fillRect(hx, hy, hw, hh);
        ctx.fillStyle = '#7c2d12';
        ctx.fillRect(hx - 2, hy - 4, hw + 4, 5);
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(hx + 6, hy + 7, 6, 8);
        ctx.fillRect(hx + hw - 12, hy + 7, 6, 8);
      });

      // Glowing Guayas River reflections
      const river = ctx.createLinearGradient(0, 130, 0, 192);
      river.addColorStop(0, '#1e3a8a');
      river.addColorStop(0.5, '#0284c7');
      river.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = river;
      ctx.fillRect(0, 130, 256, 62);
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(253, 224, 71, 0.55)' : 'rgba(251, 113, 133, 0.45)';
        ctx.fillRect(14 + ((i * 37) % 210), 138 + (i % 5) * 10, 26, 4);
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return trackTexture(tex);
  }

  public buildCasaTallerMuseo(groundY: (x: number, z: number) => number): THREE.Group {
    const cx = CASA_MUSEO_POS.x;
    const cz = CASA_MUSEO_POS.z;
    const cy = groundY(cx, cz);

    const house = new THREE.Group();
    house.name = 'CasaTallerMuseo_Basilica';
    house.position.set(cx, cy, cz);

    // Materials
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 });
    const carvedStoneMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.85 });
    const adobeMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.88 });
    const interiorWallMat = new THREE.MeshStandardMaterial({ color: 0xfaf6ee, roughness: 0.9 });
    const cedarMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.72 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.45, metalness: 0.75 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      roughness: 0.15,
      metalness: 0.3,
      transparent: true,
      opacity: 0.45,
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.32, metalness: 0.8 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xb48a2c, roughness: 0.35, metalness: 0.75 });

    const floorTex = this.makeTerracottaFloorTexture();
    const floorMat = new THREE.MeshStandardMaterial({
      color: floorTex ? 0xffffff : 0xb85d3b,
      ...(floorTex ? { map: floorTex } : {}),
      roughness: 0.78,
    });

    const roofTex = this.makeClayRoofTexture();
    const roofMat = new THREE.MeshStandardMaterial({
      color: roofTex ? 0xffffff : 0xa34a2d,
      ...(roofTex ? { map: roofTex } : {}),
      roughness: 0.82,
    });

    // Grand 2-story colonial Quito mansion-museum: 24m wide (x: -12..+12), 18m deep (z: -9..+9), 8.8m tall!
    // Front facade faces -Z (directly toward the Basílica del Voto Nacional at x: 160, z: -40)
    const halfW = 12.0;
    const halfD = 9.0;
    const wallH = 8.8;
    const wallBaseY = 0.34 + wallH / 2;
    const wallThick = 0.46;
    const stoneTrimMat = new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.85 });
    const velvetRopeMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.72 });
    const geraniumMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
    const lanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    // 1) Volcanic-stone ashlar foundation plinth & grand 3-step stone entrance
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(25.2, 0.34, 19.2), stoneMat);
    plinth.position.set(0, 0.17, 0);
    house.add(plinth);
    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(6.8 - s * 0.4, 0.11, 0.65), carvedStoneMat);
      step.position.set(0, 0.055 + s * 0.11, -10.55 + s * 0.55);
      house.add(step);
    }

    // 2) Checkered terracotta & warm limestone museum floor
    const floor = new THREE.Mesh(new THREE.BoxGeometry(23.6, 0.05, 17.6), floorMat);
    floor.position.set(0, 0.36, 0);
    house.add(floor);
    const tileOverlay = new THREE.Mesh(
      new THREE.PlaneGeometry(10.5, 8.2),
      new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.65, metalness: 0.05 }),
    );
    tileOverlay.rotation.x = -Math.PI / 2;
    tileOverlay.position.set(0, 0.39, -0.8);
    house.add(tileOverlay);

    // 3) 2-story whitewashed colonial adobe walls with wide 4.2m open entrance doorway (z = -9)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(24.46, wallH, wallThick), adobeMat);
    backWall.position.set(0, wallBaseY, halfD);
    const backWainscot = new THREE.Mesh(new THREE.BoxGeometry(23.6, 1.05, 0.08), stoneMat);
    backWainscot.position.set(0, 0.86, halfD - 0.25);
    house.add(backWall, backWainscot);

    for (const sx of [-1, 1]) {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallH, 18.0), adobeMat);
      sideWall.position.set(sx * halfW, wallBaseY, 0);
      const sideWainscot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 17.5), stoneMat);
      sideWainscot.position.set(sx * (halfW - 0.25), 0.86, 0);
      const extDado = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.0, 18.4), stoneMat);
      extDado.position.set(sx * (halfW + 0.24), 0.84, 0);
      const beltCourse = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 18.6), stoneTrimMat);
      beltCourse.position.set(sx * (halfW + 0.26), 4.65, 0);
      house.add(sideWall, sideWainscot, extDado, beltCourse);
    }

    // Front wall with wide 4.2m open portal (x: -2.1..+2.1, y: 0.34..4.4)
    const frontSegW = 10.13;
    const frontLeft = new THREE.Mesh(new THREE.BoxGeometry(frontSegW, wallH, wallThick), adobeMat);
    frontLeft.position.set(-7.165, wallBaseY, -halfD);
    const frontRight = new THREE.Mesh(new THREE.BoxGeometry(frontSegW, wallH, wallThick), adobeMat);
    frontRight.position.set(7.165, wallBaseY, -halfD);
    const frontTransom = new THREE.Mesh(new THREE.BoxGeometry(4.4, wallH - 4.06, wallThick), adobeMat);
    frontTransom.position.set(0, 4.4 + (wallH - 4.06) * 0.5, -halfD);
    const frontDadoL = new THREE.Mesh(new THREE.BoxGeometry(10.1, 1.0, 0.1), stoneMat);
    frontDadoL.position.set(-7.1, 0.84, -halfD - 0.24);
    const frontDadoR = new THREE.Mesh(new THREE.BoxGeometry(10.1, 1.0, 0.1), stoneMat);
    frontDadoR.position.set(7.1, 0.84, -halfD - 0.24);
    const frontBelt = new THREE.Mesh(new THREE.BoxGeometry(24.6, 0.24, 0.18), stoneTrimMat);
    frontBelt.position.set(0, 4.65, -halfD - 0.26);
    house.add(frontLeft, frontRight, frontTransom, frontDadoL, frontDadoR, frontBelt);

    // Grand carved volcanic-stone entrance portal arch + heavy studded cedar double doors swung open!
    for (const sx of [-2.35, 2.35]) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.35, 0.72), carvedStoneMat);
      pilaster.position.set(sx, 2.5, -halfD - 0.06);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.22, 0.84), stoneMat);
      cap.position.set(sx, 4.62, -halfD - 0.06);
      house.add(pilaster, cap);
      // Heavy cedar double door leaf swung open inward
      const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.95, 3.9, 0.14), cedarMat);
      doorLeaf.position.set(sx > 0 ? 2.02 : -2.02, 2.3, -halfD + 1.15);
      doorLeaf.rotation.y = sx > 0 ? -Math.PI * 0.42 : Math.PI * 0.42;
      for (const sy of [-1.2, -0.4, 0.4, 1.2]) {
        const stud = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), brassMat);
        stud.position.set(sx > 0 ? -0.75 : 0.75, sy, -0.08);
        doorLeaf.add(stud);
      }
      house.add(doorLeaf);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.36, 0.76), carvedStoneMat);
    lintel.position.set(0, 4.78, -halfD - 0.08);
    const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.56, 0.84), stoneMat);
    keystone.position.set(0, 4.86, -halfD - 0.12);
    house.add(lintel, keystone);

    // Ornate museum plaque above entrance portal
    const signTex = this.makeMuseumSignTexture();
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 1.05, 0.12),
      new THREE.MeshStandardMaterial({
        color: signTex ? 0xffffff : 0x291a12,
        ...(signTex ? { map: signTex } : {}),
        roughness: 0.48,
      }),
    );
    signBoard.position.set(0, 5.55, -halfD - 0.3);
    house.add(signBoard);

    // Warm wrought-iron facade lanterns flanking the entrance & corners
    for (const lx of [-2.95, 2.95, -10.8, 10.8]) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.42), ironMat);
      bracket.position.set(lx, 3.6, -halfD - 0.38);
      const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.38, 6), lanternGlowMat);
      cage.position.set(lx, 3.38, -halfD - 0.54);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.16, 6), ironMat);
      cap.position.set(lx, 3.64, -halfD - 0.54);
      house.add(bracket, cage, cap);
    }

    // Helper: shuttered arched French window with carved cedar balcony & geranium planter
    const addColonialBalcony = (wx: number, wy: number, wz: number, rotY: number, hasPlanter: boolean) => {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, wz);
      wg.rotation.y = rotY;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.65, 0.16), cedarMat);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(1.56, 2.34, 0.18), glassMat);
      const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.34, 0.2), cedarMat);
      const mullH = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.07, 0.2), cedarMat);
      for (const sx of [-1.14, 1.14]) {
        const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.38, 2.55, 0.07), cedarMat);
        shutter.position.set(sx, 0, 0.1);
        wg.add(shutter);
      }
      const slab = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, 0.95), cedarMat);
      slab.position.set(0, -1.36, 0.45);
      for (const cx2 of [-1.05, 0, 1.05]) {
        const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.65), cedarMat);
        corbel.position.set(cx2, -1.58, 0.3);
        wg.add(corbel);
      }
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.06, 0.06), ironMat);
      railTop.position.set(0, -0.42, 0.88);
      const railBot = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.06, 0.06), ironMat);
      railBot.position.set(0, -1.24, 0.88);
      wg.add(frame, pane, mullV, mullH, slab, railTop, railBot);
      for (let bi = -5; bi <= 5; bi++) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.84, 6), ironMat);
        bar.position.set(bi * 0.24, -0.83, 0.88);
        wg.add(bar);
      }
      if (hasPlanter) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 0.24), ceramicMatPlaceholder());
        box.position.set(0, -0.34, 0.95);
        wg.add(box);
        for (const fx of [-0.36, -0.12, 0.12, 0.36]) {
          const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), leafMat);
          leaf.position.set(fx, -0.18, 0.95);
          const flower = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 6), geraniumMat);
          flower.position.set(fx, -0.1, 0.97);
          wg.add(leaf, flower);
        }
      }
      house.add(wg);
    };
    function ceramicMatPlaceholder() {
      return new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.65 });
    }

    // Ground-floor front windows
    addColonialBalcony(-7.4, 2.55, -halfD - 0.26, Math.PI, false);
    addColonialBalcony(7.4, 2.55, -halfD - 0.26, Math.PI, false);
    // 2nd-story iconic 3 carved Quito balconies facing the Basílica!
    addColonialBalcony(-7.4, 6.65, -halfD - 0.26, Math.PI, true);
    addColonialBalcony(0, 6.65, -halfD - 0.26, Math.PI, true);
    addColonialBalcony(7.4, 6.65, -halfD - 0.26, Math.PI, true);
    // Side facade upper & lower windows
    for (const wz of [-4.2, 4.2]) {
      addColonialBalcony(-halfW - 0.26, 2.55, wz, -Math.PI / 2, false);
      addColonialBalcony(-halfW - 0.26, 6.65, wz, -Math.PI / 2, true);
      addColonialBalcony(halfW + 0.26, 2.55, wz, Math.PI / 2, false);
      addColonialBalcony(halfW + 0.26, 6.65, wz, Math.PI / 2, true);
    }

    // 4) Interior Mezzanine Wood Gallery & Carved Cedar Staircase along the back wall!
    const mezzDeck = new THREE.Mesh(new THREE.BoxGeometry(23.2, 0.24, 3.8), cedarMat);
    mezzDeck.position.set(0, 4.55, halfD - 2.15);
    const mezzRail = new THREE.Mesh(new THREE.BoxGeometry(23.2, 0.08, 0.1), cedarMat);
    mezzRail.position.set(0, 5.55, halfD - 4.0);
    house.add(mezzDeck, mezzRail);
    for (let bx = -11; bx <= 11; bx += 2.2) {
      const baluster = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.0, 6), ironMat);
      baluster.position.set(bx, 5.05, halfD - 4.0);
      house.add(baluster);
    }
    for (const sx of [-9.5, -3.2, 3.2, 9.5]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 4.2, 10), cedarMat);
      col.position.set(sx, 2.45, halfD - 3.9);
      house.add(col);
    }
    // Carved cedar staircase ascending to the mezzanine on the East-back corner
    for (let s = 0; s < 14; s++) {
      const stair = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.34), cedarMat);
      stair.position.set(9.8, 0.52 + s * 0.29, halfD - 4.2 - (13 - s) * 0.32);
      house.add(stair);
    }

    // Exposed dark timber ceiling beams & glass skylight atrium
    for (let bz = -7.2; bz <= 7.21; bz += 2.4) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(23.6, 0.28, 0.26), cedarMat);
      beam.position.set(0, 8.75, bz);
      house.add(beam);
    }

    // 3 Glowing Brass Colonial Chandeliers hanging down the grand hall
    const chandelierMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    for (const cx2 of [-6.4, 0, 6.4]) {
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), brassMat);
      chain.position.set(cx2, 7.65, -0.5);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.055, 8, 16), brassMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(cx2, 6.55, -0.5);
      house.add(chain, ring);
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), chandelierMat);
        globe.position.set(cx2 + Math.cos(ang) * 0.75, 6.66, -0.5 + Math.sin(ang) * 0.75);
        house.add(globe);
      }
    }

    const galleryLight = new THREE.PointLight(0xffe4b5, 2.2, 28, 1.35);
    galleryLight.position.set(0, 6.2, -0.5);
    house.add(galleryLight);

    // 5) Overhanging hipped clay barrel-tile roof with carved corbel eaves, skylight atrium & bell-gable cupola
    const roofFront = new THREE.Mesh(new THREE.BoxGeometry(26.6, 0.28, 11.4), roofMat);
    roofFront.position.set(0, 10.65, -5.05);
    roofFront.rotation.x = -0.34;
    const roofBack = new THREE.Mesh(new THREE.BoxGeometry(26.6, 0.28, 11.4), roofMat);
    roofBack.position.set(0, 10.65, 5.05);
    roofBack.rotation.x = 0.34;
    const ridgeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 26.8, 8), roofMat);
    ridgeCap.rotation.z = Math.PI / 2;
    ridgeCap.position.set(0, 12.55, 0);
    // Central glass skylight atrium + colonial bell-gable cupola
    const skylight = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.45, 5.2), glassMat);
    skylight.position.set(0, 12.45, 0);
    const cupolaBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 1.8), adobeMat);
    cupolaBase.position.set(0, 13.0, -5.8);
    const cupolaRoof = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.4, 4), roofMat);
    cupolaRoof.rotation.y = Math.PI / 4;
    cupolaRoof.position.set(0, 14.35, -5.8);
    house.add(roofFront, roofBack, ridgeCap, skylight, cupolaBase, cupolaRoof);

    // Carved wooden corbel eaves under front roof overhang
    for (let ex = -11.5; ex <= 11.5; ex += 2.3) {
      const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 1.1), cedarMat);
      corbel.position.set(ex, 8.92, -halfD - 0.65);
      house.add(corbel);
    }

    // Triangular adobe gable pediments on West & East ends
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-halfD, 0);
    gableShape.lineTo(halfD, 0);
    gableShape.lineTo(0, 3.7);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.46, bevelEnabled: false });
    for (const gx of [-halfW - 0.22, halfW - 0.24]) {
      const gable = new THREE.Mesh(gableGeo, adobeMat);
      gable.rotation.y = Math.PI / 2;
      gable.position.set(gx, 9.0, 0);
      house.add(gable);
    }

    // 6) 6 Large Framed Procedural Artworks + individual picture spotlights + velvet barrier ropes
    const artworks: {
      kind: 'manos' | 'cotopaxi' | 'basilica' | 'galapagos' | 'chakana' | 'las_penas';
      fallback: number;
      x: number;
      y: number;
      z: number;
      rotY: number;
    }[] = [
      { kind: 'manos', fallback: 0xc87d28, x: -11.68, y: 2.75, z: -3.5, rotY: Math.PI / 2 },
      { kind: 'cotopaxi', fallback: 0xe87d42, x: -11.68, y: 2.75, z: 3.5, rotY: Math.PI / 2 },
      { kind: 'basilica', fallback: 0x1e3a8a, x: -5.5, y: 2.75, z: 8.68, rotY: Math.PI },
      { kind: 'galapagos', fallback: 0x14b8a6, x: 5.5, y: 2.75, z: 8.68, rotY: Math.PI },
      { kind: 'chakana', fallback: 0xfacc15, x: 11.68, y: 2.75, z: 3.5, rotY: -Math.PI / 2 },
      { kind: 'las_penas', fallback: 0x06b6d4, x: 11.68, y: 2.75, z: -3.5, rotY: -Math.PI / 2 },
    ];
    for (const art of artworks) {
      const frameGroup = new THREE.Group();
      frameGroup.position.set(art.x, art.y, art.z);
      frameGroup.rotation.y = art.rotY;

      const outerFrame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.55, 0.14), cedarMat);
      const goldFrame = new THREE.Mesh(new THREE.BoxGeometry(3.12, 2.28, 0.16), goldMat);
      const matBoard = new THREE.Mesh(
        new THREE.BoxGeometry(2.92, 2.08, 0.175),
        new THREE.MeshStandardMaterial({ color: 0xf5f0e6, roughness: 0.9 }),
      );
      const artTex = this.makeArtworkTexture(art.kind);
      const canvasMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(2.74, 1.9),
        new THREE.MeshStandardMaterial({
          color: artTex ? 0xffffff : art.fallback,
          ...(artTex ? { map: artTex } : {}),
          roughness: 0.55,
        }),
      );
      canvasMesh.position.z = 0.095;
      // Brass picture light bar mounted above each artwork
      const picLightBar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 8), brassMat);
      picLightBar.rotation.z = Math.PI / 2;
      picLightBar.position.set(0, 1.48, 0.28);
      const picBulb = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 0.05), lanternGlowMat);
      picBulb.position.set(0, 1.44, 0.28);
      const nameplate = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.04), brassMat);
      nameplate.position.set(0, -1.5, 0.04);

      frameGroup.add(outerFrame, goldFrame, matBoard, canvasMesh, picLightBar, picBulb, nameplate);
      house.add(frameGroup);
    }

    // 7) Central carved stone pedestal with iconic Vasija de Barro ceramic sculpture & velvet rope stanchions
    const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.42, metalness: 0.12 });
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x785a32, roughness: 0.34, metalness: 0.78 });

    const centerPedestal = new THREE.Group();
    centerPedestal.position.set(0, 0.38, -0.5);
    const pedBase = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.24, 1.8), stoneMat);
    pedBase.position.y = 0.12;
    const pedShaft = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.15, 1.2), carvedStoneMat);
    pedShaft.position.y = 0.8;
    const pedCap = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 1.6), stoneMat);
    pedCap.position.y = 1.45;
    const vasijaBelly = new THREE.Mesh(new THREE.SphereGeometry(0.56, 14, 12).scale(1, 0.82, 1), ceramicMat);
    vasijaBelly.position.y = 2.02;
    const vasijaNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.42, 12), ceramicMat);
    vasijaNeck.position.y = 2.55;
    const vasijaRim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.055, 8, 16), goldMat);
    vasijaRim.rotation.x = Math.PI / 2;
    vasijaRim.position.y = 2.76;
    centerPedestal.add(pedBase, pedShaft, pedCap, vasijaBelly, vasijaNeck, vasijaRim);
    // 4 brass stanchion posts with burgundy velvet barrier ropes
    const ropePts = [[-1.6, -1.6], [1.6, -1.6], [1.6, 1.6], [-1.6, 1.6]];
    for (let i = 0; i < ropePts.length; i++) {
      const [px, pz] = ropePts[i];
      const [nx, nz] = ropePts[(i + 1) % ropePts.length];
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.92, 8), brassMat);
      post.position.set(px, 0.46, pz);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), brassMat);
      ball.position.set(px, 0.94, pz);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.2, 6), velvetRopeMat);
      rope.position.set((px + nx) * 0.5, 0.78, (pz + nz) * 0.5);
      if (Math.abs(nx - px) > 0.1) rope.rotation.z = Math.PI / 2;
      else rope.rotation.x = Math.PI / 2;
      centerPedestal.add(post, ball, rope);
    }
    house.add(centerPedestal);

    // 8) Artist Atelier Corner: paint-stained worktable, wooden easels, jars, palette & brushes
    const addStudioEasel = (ex: number, ez: number, rotY: number, artKind: 'manos' | 'cotopaxi') => {
      const eg = new THREE.Group();
      eg.position.set(ex, 0.38, ez);
      eg.rotation.y = rotY;
      for (const lx of [-0.36, 0.36]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.065, 2.05, 0.065), cedarMat);
        leg.position.set(lx * 0.72, 1.0, 0.12);
        leg.rotation.z = lx < 0 ? -0.14 : 0.14;
        leg.rotation.x = -0.14;
        eg.add(leg);
      }
      const backLeg = new THREE.Mesh(new THREE.BoxGeometry(0.065, 1.98, 0.065), cedarMat);
      backLeg.position.set(0, 0.94, -0.48);
      backLeg.rotation.x = 0.36;
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.07, 0.14), cedarMat);
      ledge.position.set(0, 0.92, 0.24);
      const wipTex = this.makeArtworkTexture(artKind);
      const wipCanvas = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.72, 0.045),
        new THREE.MeshStandardMaterial({
          color: wipTex ? 0xffffff : 0xd98a2b,
          ...(wipTex ? { map: wipTex } : {}),
          roughness: 0.7,
        }),
      );
      wipCanvas.position.set(0, 1.34, 0.15);
      wipCanvas.rotation.x = -0.16;
      eg.add(backLeg, ledge, wipCanvas);
      house.add(eg);
    };
    addStudioEasel(-7.8, -5.2, 0.55, 'manos');
    addStudioEasel(7.8, -5.2, -0.55, 'cotopaxi');

    // Artist's worktable with terracotta jars, palette & upright brushes
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 1.1), cedarMat);
    tableTop.position.set(-8.6, 1.18, 1.8);
    for (const [lx, lz] of [[-9.7, 1.35], [-7.5, 1.35], [-9.7, 2.25], [-7.5, 2.25]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.82, 0.1), cedarMat);
      leg.position.set(lx, 0.77, lz);
      house.add(leg);
    }
    const jar1 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.26, 8), ceramicMat);
    jar1.position.set(-9.1, 1.36, 1.7);
    const jar2 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.22, 8), bronzeMat);
    jar2.position.set(-8.7, 1.34, 1.9);
    house.add(tableTop, jar1, jar2);

    // 9) Museum viewing benches flanking the central sculpture
    for (const bx of [-5.2, 5.2]) {
      const bench = new THREE.Group();
      bench.position.set(bx, 0.38, -0.5);
      for (const sz of [-0.22, 0, 0.22]) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.07, 0.18), cedarMat);
        slat.position.set(0, 0.46, sz);
        bench.add(slat);
      }
      for (const lx of [-1.1, 1.1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.62), cedarMat);
        leg.position.set(lx, 0.22, 0);
        const brassFoot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.64), brassMat);
        brassFoot.position.set(lx, 0.03, 0);
        bench.add(leg, brassFoot);
      }
      house.add(bench);
    }

    batchStaticMeshes(house);
    return house;
  }
  }
  return new CasaMuseoBuilder().buildCasaTallerMuseo(groundY);
}