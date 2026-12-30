import * as THREE from 'three';
import type { VenueTheme } from '../../types';
import { createComicSignTexture } from '../textures';
import type { VenueBuildContext } from './venueContext';

export function buildSportsVenue(v: VenueTheme, ctx: VenueBuildContext): boolean {
  const {
    aniso, venueGroup, plazaFloor, mats, asphalt, flickeringFlames, activeSignTextures, stadiumCrowdBase,
    addSignboard, addFlagPole, addInstancedLamps, addAndeanBackdrop,
  } = ctx;

    if (v === 'estadio_atahualpa_2001') {
      // ESTADIO OLÍMPICO ATAHUALPA — 7 NOV 2001 (ECUADOR vs URUGUAY)
      plazaFloor.material = mats.grassField;

      // Crisp pitch markings (penalty box, sidelines, center circle)
      const lineMat = mats.whiteLine;
      const addLine = (w: number, d: number, x: number, z: number) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lineMat);
        m.rotation.x = -Math.PI / 2;
        m.position.set(x, 0.03, z);
        venueGroup.add(m);
      };
      addLine(38, 0.25, 0, -9.8); // Goal line
      addLine(38, 0.25, 0, 20.5); // Bottom touchline
      addLine(0.25, 30.5, -19, 5.35);
      addLine(0.25, 30.5, 19, 5.35);
      addLine(18, 0.24, 0, -1.2); // Penalty box front
      addLine(0.24, 8.6, -9, -5.5);
      addLine(0.24, 8.6, 9, -5.5);
      const centerRing = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.45, 32), lineMat);
      centerRing.rotation.x = -Math.PI / 2;
      centerRing.position.set(0, 0.03, 12.5);
      venueGroup.add(centerRing);

      // 3D Soccer Goal at z = -9.8 (width 8.8m, height 3.2m)
      const postGeo = new THREE.CylinderGeometry(0.14, 0.14, 3.3, 10);
      const leftPost = new THREE.Mesh(postGeo, lineMat);
      leftPost.position.set(-4.4, 1.65, -9.8);
      const rightPost = new THREE.Mesh(postGeo, lineMat);
      rightPost.position.set(4.4, 1.65, -9.8);
      const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 9.0, 10), lineMat);
      crossbar.rotation.z = Math.PI / 2;
      crossbar.position.set(0, 3.25, -9.8);
      const netMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        wireframe: true,
      });
      const backNet = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 3.2, 18, 8), netMat);
      backNet.position.set(0, 1.6, -12.0);
      const topNet = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 2.2, 18, 5), netMat);
      topNet.rotation.x = Math.PI / 2;
      topNet.position.set(0, 3.2, -10.9);
      venueGroup.add(leftPost, rightPost, crossbar, backNet, topNet);

      // 3-Sided Tiered Concrete Grandstands
      for (let tier = 0; tier < 4; tier++) {
        const h = 1.4 + tier * 1.45;
        const northStand = new THREE.Mesh(new THREE.BoxGeometry(52, 1.4, 2.4), mats.stone);
        northStand.position.set(0, h, -16.0 - tier * 2.3);
        const westStand = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 42), mats.stone);
        westStand.position.set(-24.0 - tier * 2.3, h, 4);
        const eastStand = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 42), mats.stone);
        eastStand.position.set(24.0 + tier * 2.3, h, 4);
        venueGroup.add(northStand, westStand, eastStand);
      }

      // 240 Realistic Instanced Ecuadorian Fans (sculpted torso/shoulders + head, ~78% yellow / ~22% blue!)
      const fanBodyGeo = new THREE.CylinderGeometry(0.32, 0.23, 0.78, 8);
      const fanHeadGeo = new THREE.SphereGeometry(0.19, 8, 6);
      const fanBodyMat = new THREE.MeshStandardMaterial({ roughness: 0.68 });
      const fanHeadMat = new THREE.MeshStandardMaterial({ roughness: 0.55 });
      const fanPositions: Array<{ x: number; y: number; z: number; phase: number; color: number; skin: number }> = [];
      // 7 yellow vs 2 blue (~78% yellow, ~22% blue — clearly more yellow than blue!)
      const jerseyColors = [0xfacc15, 0xfacc15, 0xfde047, 0xfacc15, 0x1d4ed8, 0xfacc15, 0xfde047, 0x2563eb, 0xfacc15];
      const skinTones = [0xe0b28e, 0xd1946a, 0xc98b63, 0x9e6240, 0xd9a17b];
      for (let tier = 0; tier < 4; tier++) {
        const y = 2.5 + tier * 1.45;
        for (let i = 0; i < 32; i++) {
          fanPositions.push({
            x: -22 + i * 1.42 + (tier % 2) * 0.5,
            y,
            z: -16.0 - tier * 2.3,
            phase: Math.random() * Math.PI * 2,
            color: jerseyColors[(i * 3 + tier) % jerseyColors.length],
            skin: skinTones[(i + tier) % skinTones.length],
          });
        }
        for (let i = 0; i < 14; i++) {
          fanPositions.push({
            x: -24.0 - tier * 2.3,
            y,
            z: -11 + i * 2.2,
            phase: Math.random() * Math.PI * 2,
            color: jerseyColors[(i * 2 + tier) % jerseyColors.length],
            skin: skinTones[(i + tier + 1) % skinTones.length],
          });
          fanPositions.push({
            x: 24.0 + tier * 2.3,
            y,
            z: -11 + i * 2.2,
            phase: Math.random() * Math.PI * 2,
            color: jerseyColors[(i * 5 + tier) % jerseyColors.length],
            skin: skinTones[(i + tier + 2) % skinTones.length],
          });
        }
      }
      const _scBodies = new THREE.InstancedMesh(fanBodyGeo, fanBodyMat, fanPositions.length);
      const _scHeads = new THREE.InstancedMesh(fanHeadGeo, fanHeadMat, fanPositions.length);
      const d = new THREE.Object3D();
      const col = new THREE.Color();
      fanPositions.forEach((fp, idx) => {
        d.position.set(fp.x, fp.y, fp.z);
        d.scale.set(1.15, 1, 0.72); // Broad shoulder silhouette
        d.updateMatrix();
        _scBodies.setMatrixAt(idx, d.matrix);
        col.setHex(fp.color);
        _scBodies.setColorAt(idx, col);

        d.position.set(fp.x, fp.y + 0.56, fp.z);
        d.scale.set(1, 1.05, 1);
        d.updateMatrix();
        _scHeads.setMatrixAt(idx, d.matrix);
        col.setHex(fp.skin);
        _scHeads.setColorAt(idx, col);
      });
      _scBodies.instanceMatrix.needsUpdate = true;
      _scHeads.instanceMatrix.needsUpdate = true;
      if (_scBodies.instanceColor) _scBodies.instanceColor.needsUpdate = true;
      if (_scHeads.instanceColor) _scHeads.instanceColor.needsUpdate = true;
      stadiumCrowdBase.length = 0;
      stadiumCrowdBase.push(...fanPositions.map(({ x, y, z, phase }) => ({ x, y, z, phase })));
      venueGroup.add(_scBodies, _scHeads);
      ctx.setStadiumCrowd(_scBodies, _scHeads);

      // Giant Stadium Scoreboard above north stand
      const sbTex = createComicSignTexture('ATAHUALPA · 7 NOV 2001', 'ECU  0  -  1  URU', '#0f172a', '#facc15', aniso);
      activeSignTextures.push(sbTex);
      const _sm = new THREE.Mesh(
        new THREE.PlaneGeometry(18, 4.2),
        new THREE.MeshBasicMaterial({ map: sbTex }),
      ); ctx.setStadiumScoreMesh(_sm);
      _sm.position.set(0, 12.2, -23.2);
      venueGroup.add(_sm);

      // 4 Floodlight Towers
      for (const [tx, tz] of [[-26, -18], [26, -18], [-26, 20], [26, 20]]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 19, 8), mats.steel);
        pole.position.set(tx, 9.5, tz);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.8, 0.8), mats.lampGlow);
        lamp.position.set(tx, 19.2, tz);
        lamp.lookAt(0, 0, 2);
        venueGroup.add(pole, lamp);
      }
      addFlagPole(-18, 0, -9.8, 2.2);
      addFlagPole(18, 0, -9.8, 2.2);
    return true;
  }
    if (v === 'atlanta_1996' || v === 'giro_carapaz_2019') {
      const isBike = v === 'giro_carapaz_2019';
      // Lush infield grass covering the full arena; oval track sits centered at (0, 7.0) with rx=16.5, rz=10.5
      plazaFloor.material = mats.grassOuter;
      const trackMat = isBike
        ? mats.asphalt
        : new THREE.MeshStandardMaterial({ color: 0xb5442e, roughness: 0.84 });

      // Helper to build a closed flat oval ribbon via Shape + hole
      const makeOvalRing = (rxIn: number, rzIn: number, rxOut: number, rzOut: number, mat: THREE.Material, y: number) => {
        const outer = new THREE.Shape();
        const segs = 48;
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          const x = Math.cos(a) * rxOut;
          const z = Math.sin(a) * rzOut;
          if (i === 0) outer.moveTo(x, z);
          else outer.lineTo(x, z);
        }
        const hole = new THREE.Path();
        for (let i = segs; i >= 0; i--) {
          const a = (i / segs) * Math.PI * 2;
          const x = Math.cos(a) * rxIn;
          const z = Math.sin(a) * rzIn;
          if (i === segs) hole.moveTo(x, z);
          else hole.lineTo(x, z);
        }
        outer.holes.push(hole);
        const geo = new THREE.ShapeGeometry(outer);
        const m = new THREE.Mesh(geo, mat);
        m.rotation.x = -Math.PI / 2;
        m.position.set(0, y, 7.0);
        m.receiveShadow = true;
        return m;
      };

      // Main oval circuit surface + crisp inner/outer lane curbs
      venueGroup.add(makeOvalRing(13.2, 7.2, 19.8, 13.8, trackMat, 0.025));
      venueGroup.add(makeOvalRing(13.1, 7.1, 13.38, 7.38, mats.whiteLine, 0.038));
      venueGroup.add(makeOvalRing(19.62, 13.62, 19.9, 13.9, mats.whiteLine, 0.038));

      // Centerline dashes / extra lane lines
      const dashMat = isBike ? mats.gold : mats.whiteLine;
      const dashCount = 32;
      for (let i = 0; i < dashCount; i++) {
        const a = (i / dashCount) * Math.PI * 2;
        const dx = Math.cos(a) * 16.5;
        const dz = 7.0 + Math.sin(a) * 10.5;
        const tx = -Math.sin(a) * 16.5;
        const tz = Math.cos(a) * 10.5;
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 1.5), dashMat);
        dash.rotation.x = -Math.PI / 2;
        dash.rotation.z = -Math.atan2(tx, tz);
        dash.position.set(dx, 0.042, dz);
        venueGroup.add(dash);
      }

      // Checkered Start/Finish line at bottom straight (0, 17.5)
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 8; c++) {
          const sq = new THREE.Mesh(
            new THREE.PlaneGeometry(0.7, 0.78),
            (r + c) % 2 === 0 ? mats.whiteLine : mats.iron,
          );
          sq.rotation.x = -Math.PI / 2;
          sq.position.set(-0.35 + r * 0.7, 0.048, 14.7 + c * 0.78);
          venueGroup.add(sq);
        }
      }

      // Start/Finish Overhead Arch right over (0, 17.5)
      const accentMat = isBike
        ? new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.4, emissive: 0xbe185d, emissiveIntensity: 0.35 })
        : mats.gold;
      const startArch = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.28, 8, 20, Math.PI), accentMat);
      startArch.rotation.y = Math.PI / 2;
      startArch.position.set(0, 0.1, 17.5);
      venueGroup.add(startArch);

      // Decorative low barriers around outer oval edge
      const barCount = 24;
      for (let i = 0; i < barCount; i++) {
        const a = (i / barCount) * Math.PI * 2;
        const bx = Math.cos(a) * 20.6;
        const bz = 7.0 + Math.sin(a) * 14.6;
        if (bz > 20.8 || bz < -8.0) continue;
        const tx = -Math.sin(a) * 20.6;
        const tz = Math.cos(a) * 14.6;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.75, 2.2), i % 2 === 0 ? accentMat : mats.whiteLine);
        bar.position.set(bx, 0.38, bz);
        bar.rotation.y = Math.atan2(tx, tz);
        venueGroup.add(bar);
      }

      // Infield emblem: bright grass diamond/ring in center
      venueGroup.add(makeOvalRing(0.1, 0.1, 12.6, 6.6, mats.grassField, 0.018));

      if (!isBike) {
        // Torch & rear stands for 1996 Golden Track
        const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.35, 7.5, 10), mats.steel);
        torch.position.set(-14, 3.75, -10.5);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(1.0, 2.2, 8), mats.fireGlow);
        flame.position.set(-14, 8.6, -10.5);
        flickeringFlames.push(flame);
        venueGroup.add(torch, flame);
        addSignboard('26 JUL 1996 · 2 VUELTAS', 'PISTA DE ORO · MARCHA', 0, 10.5, -9.8, 14, 1.8, 0, aniso);
      } else {
        // Snowy Andean peaks framing the cycling summit circuit
        for (const [mx, mz, mh, mr] of [[-24, -18, 24, 14], [24, -18, 26, 15], [0, -28, 30, 18]]) {
          const peak = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 6), mats.stone);
          peak.position.set(mx, mh / 2 - 2, mz);
          const snow = new THREE.Mesh(new THREE.ConeGeometry(mr * 0.48, mh * 0.48, 6), mats.snow);
          snow.position.set(mx, mh * 0.74 - 2, mz);
          venueGroup.add(peak, snow);
        }
        addSignboard('2 JUN 2019 · 3 VUELTAS', 'CIRCUITO CUMBRE · GRAN VUELTA', 0, 10.5, -9.8, 15, 1.8, 0, aniso);
      }
    return true;
  }
    if (v === 'cancha_ecuavoley') {
      // B1.1 — CANCHA DE ECUAVÓLEY DE BARRIO (RED ALTA 2.85 m)
      plazaFloor.material = mats.asphalt;
      const courtMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 });
      const court = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.08, 22.0), courtMat);
      court.position.set(0, 0.04, 4.5);
      court.receiveShadow = true;
      venueGroup.add(court);
      const borderT = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.1, 0.18), mats.whiteLine);
      borderT.position.set(0, 0.06, -6.4);
      const borderB = borderT.clone();
      borderB.position.set(0, 0.06, 15.4);
      const borderL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 22.0), mats.whiteLine);
      borderL.position.set(-9.15, 0.06, 4.5);
      const borderR = borderL.clone();
      borderR.position.set(9.15, 0.06, 4.5);
      const centerLine = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.1, 0.18), mats.whiteLine);
      centerLine.position.set(0, 0.06, 4.5);
      venueGroup.add(borderT, borderB, borderL, borderR, centerLine);
      for (const px of [-9.4, 9.4]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.2, 10), mats.steel);
        pole.position.set(px, 1.6, 4.5);
        venueGroup.add(pole);
      }
      const netMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.42, roughness: 0.9, side: THREE.DoubleSide });
      const netMesh = new THREE.Mesh(new THREE.PlaneGeometry(18.8, 0.95), netMat);
      netMesh.position.set(0, 2.45, 4.5);
      const netTape = new THREE.Mesh(new THREE.BoxGeometry(18.8, 0.12, 0.08), mats.whiteLine);
      netTape.position.set(0, 2.94, 4.5);
      venueGroup.add(netMesh, netTape);
      for (const side of [-1, 1]) {
        for (let step = 0; step < 3; step++) {
          const bench = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45 + step * 0.45, 18), mats.stone);
          bench.position.set(side * (12.8 + step * 1.45), (0.45 + step * 0.45) / 2, 4.5);
          venueGroup.add(bench);
        }
      }
      addSignboard('FERIA ARCADE · ECUADOR', 'CANCHA DE ECUAVÓLEY 3D', 0, 5.8, -10.5, 13, 1.6, 0, aniso);
      addInstancedLamps([[-12, -5], [12, -5], [-12, 14], [12, 14]]);
    return true;
  }
  return false;
}
