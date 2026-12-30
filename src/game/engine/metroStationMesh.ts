import * as THREE from 'three';
import { markDynamic } from './staticBatch';
import {
  METRO_NORTH_STRAIGHT,
  METRO_SOUTH_STRAIGHT,
  METRO_STATIONS,
  METRO_TUNNEL_DEPTH,
  createDynamicArrivalBoard,
  createMetroLogoMaterial,
  createMetroRouteMapMaterial,
  createMetroSignMaterial,
  sampleMetroHermite,
  type DynamicBoard,
  type MetroStation,
} from './metroTextures';

export interface MetroStationRig {
  group: THREE.Group;
  turnstileFlaps: THREE.Mesh[];
  turnstileLeds: THREE.MeshBasicMaterial[];
  warningEdgeMat: THREE.MeshBasicMaterial;
  arrivalBoard: DynamicBoard;
  escalatorStepsDown: THREE.InstancedMesh;
  escalatorStepsUp: THREE.InstancedMesh;
  commuters: THREE.Group[];
  stepCount: number;
  platformDrop: number;
  rampRun: number;
}

const ESCALATOR_STEPS = 42;
const RAMP_RUN = 26.0;
const _escDummy = new THREE.Object3D();

/** Shared update helper for animated scrolling escalator step bands. */
export function updateEscalatorSteps(rig: MetroStationRig, phase: number): void {
  const { platformDrop, rampRun, stepCount } = rig;
  for (let s = 0; s < stepCount; s++) {
    const downFrac = ((s / stepCount) + phase) % 1;
    const upFrac = ((s / stepCount) + (1 - (phase % 1))) % 1;

    _escDummy.position.set(3.0, -downFrac * platformDrop - 0.1, -1.0 - downFrac * rampRun);
    _escDummy.updateMatrix();
    rig.escalatorStepsDown.setMatrixAt(s, _escDummy.matrix);

    _escDummy.position.set(-3.0, -upFrac * platformDrop - 0.1, -1.0 - upFrac * rampRun);
    _escDummy.updateMatrix();
    rig.escalatorStepsUp.setMatrixAt(s, _escDummy.matrix);
  }
  rig.escalatorStepsDown.instanceMatrix.needsUpdate = true;
  rig.escalatorStepsUp.instanceMatrix.needsUpdate = true;
}

/**
 * Builds the continuous illuminated subterranean Metro de Quito Línea 1 tunnel
 * connecting all stations with arched concrete walls, twin rails, sleepers,
 * overhead catenary wire, and alternating cool/warm ring LEDs.
 */
export function buildSubterraneanTunnel(
  stations: readonly MetroStation[],
  getTunnelCenterPos: (idx: number) => { x: number; y: number; z: number },
): THREE.Group {
  const tunnel = new THREE.Group();
  tunnel.name = 'MetroQuitoSubterraneanTunnel';

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x05080f, roughness: 0.96, metalness: 0.04, side: THREE.DoubleSide });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x060a12, roughness: 0.96, metalness: 0.04 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.85 });
  const catenaryMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.75 });
  const coolLedMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa });
  const warmLedMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });

  const tunnelW = 6.8;
  const tunnelH = 5.4;
  const wallThick = 0.24;
  const segments = 20;

  for (let i = 0; i < stations.length - 1; i++) {
    const a = getTunnelCenterPos(i);
    const b = getTunnelCenterPos(i + 1);
    const p0 = { x: a.x, y: a.y, z: a.z - METRO_NORTH_STRAIGHT };
    const p1 = { x: b.x, y: b.y, z: b.z + METRO_SOUTH_STRAIGHT };

    for (let k = 0; k < segments; k++) {
      const s0 = sampleMetroHermite(p0, p1, k / segments);
      const s1 = sampleMetroHermite(p0, p1, (k + 1) / segments);
      const dx = s1.x - s0.x;
      const dy = s1.y - s0.y;
      const dz = s1.z - s0.z;
      const horizLen = Math.hypot(dx, dz) || 1;
      const len = Math.hypot(horizLen, dy) + 0.6;

      const seg = new THREE.Group();
      seg.position.set((s0.x + s1.x) * 0.5, (s0.y + s1.y) * 0.5, (s0.z + s1.z) * 0.5);
      seg.rotation.order = 'YXZ';
      seg.rotation.y = Math.atan2(dx, dz);
      seg.rotation.x = -Math.atan2(dy, horizLen);

      const ceiling = new THREE.Mesh(new THREE.BoxGeometry(tunnelW, 0.36, len), wallMat);
      ceiling.position.y = tunnelH;
      const trackBed = new THREE.Mesh(new THREE.BoxGeometry(tunnelW, 0.36, len), floorMat);
      trackBed.position.y = -0.18;
      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, tunnelH + 0.4, len), wallMat);
      leftWall.position.set(-(tunnelW * 0.5 - wallThick * 0.5), tunnelH * 0.5, 0);
      const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, tunnelH + 0.4, len), wallMat);
      rightWall.position.set(tunnelW * 0.5 - wallThick * 0.5, tunnelH * 0.5, 0);
      seg.add(ceiling, trackBed, leftWall, rightWall);

      for (const trackOffset of [-1.95, 1.95]) {
        for (const rx of [-0.72, 0.72]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, len), railMat);
          rail.position.set(trackOffset + rx, 0.13, 0);
          seg.add(rail);
        }
        const contactWire = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, len), catenaryMat);
        contactWire.position.set(trackOffset, 4.92, 0);
        seg.add(contactWire);
      }

      if (k % 3 === 1) {
        const guideMat = k % 6 === 1 ? coolLedMat : warmLedMat;
        for (const sx of [-tunnelW * 0.5 + 0.24, tunnelW * 0.5 - 0.24]) {
          const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.65), guideMat);
          lamp.position.set(sx, 2.2, 0);
          seg.add(lamp);
        }
      }

      tunnel.add(seg);
    }
  }
  return tunnel;
}

/**
 * Builds a real-scale Metro de Quito Línea 1 station:
 * surface pavilion + animated 3-lane escalator atrium + boletería & Tarjeta Ciudad turnstiles
 * + 28m x 64m x 9.5m twin-track open hall with live LED arrival boards and warning edge strip.
 */
export function buildMetroStationRig(
  st: MetroStation,
  idx: number,
  groundY: number,
  stationYaw: number,
): MetroStationRig {
  const g = new THREE.Group();
  g.name = `MetroStation_${st.id}`;
  g.position.set(st.x, groundY, st.z);
  g.rotation.y = stationYaw;

  const isSanFrancisco = st.id === 'san_francisco';
  const isLaCarolina = st.id === 'la_carolina';
  const accentCss = `#${st.accentHex.toString(16).padStart(6, '0')}`;

  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.24, metalness: 0.78 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.65 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: isLaCarolina ? 0x99f6e4 : 0xbae6fd,
    roughness: 0.08,
    metalness: 0.85,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, metalness: 0.06 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.88, metalness: 0.05 });
  const stationColorMat = new THREE.MeshStandardMaterial({ color: st.colorHex, roughness: 0.38, metalness: 0.15 });
  const stationAccentMat = new THREE.MeshStandardMaterial({ color: st.accentHex, roughness: 0.35, metalness: 0.25 });
  const graniteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.76, metalness: 0.1 });
  const whiteLedMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const cyanLedMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const greenLedMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const darkShaftMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.95, side: THREE.DoubleSide });
  const metroRedBrand = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3, metalness: 0.28 });
  const whiteArchMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.2 });

  // 1) Compact Surface Pavilion (18m x 16m x 6.4m) framing open stairwell + flush rear deck
  const surface = new THREE.Group();
  const apronMat = isSanFrancisco ? stoneMat : graniteMat;
  const frontApron = new THREE.Mesh(new THREE.BoxGeometry(20.0, 0.32, 6.5), apronMat);
  frontApron.position.set(0, -0.02, 2.5);
  const leftApron = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.32, 11.4), apronMat);
  leftApron.position.set(-7.4, -0.02, -6.45);
  const rightApron = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.32, 11.4), apronMat);
  rightApron.position.set(7.4, -0.02, -6.45);
  // Flush ground deck sealing the underground escalator tunnel behind the pavilion (no open trench!)
  const backDeck = new THREE.Mesh(new THREE.BoxGeometry(20.0, 0.36, 19.5), apronMat);
  backDeck.name = 'MetroBackDeck';
  backDeck.position.set(0, -0.02, -21.9);
  surface.add(frontApron, leftApron, rightApron, backDeck);

  // Tactile yellow warning strip across the top landing of the stairs & escalators
  const topTactile = new THREE.Mesh(
    new THREE.BoxGeometry(9.2, 0.04, 0.55),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
  );
  topTactile.name = 'MetroTopTactileStrip';
  topTactile.position.set(0, 0.15, -0.65);
  surface.add(topTactile);

  const curbL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 12.2), isSanFrancisco ? stoneMat : concreteMat);
  curbL.position.set(-5.15, 0.225, -6.45);
  const curbR = curbL.clone();
  curbR.position.x = 5.15;
  surface.add(curbL, curbR);

  const roofMat = isSanFrancisco ? stoneMat : whiteArchMat;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(18.0, 0.48, 16.0), roofMat);
  roof.position.set(0, 6.4, -5.5);
  roof.rotation.x = 0.02;
  const roofSkylight = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.16, 12.4), glassMat);
  roofSkylight.position.set(0, 6.62, -5.5);
  roofSkylight.rotation.x = 0.02;
  const roofRedTrim = new THREE.Mesh(new THREE.BoxGeometry(18.2, 0.28, 16.2), metroRedBrand);
  roofRedTrim.position.set(0, 6.08, -5.5);
  roofRedTrim.rotation.x = 0.02;
  const roofStationTrim = new THREE.Mesh(new THREE.BoxGeometry(18.14, 0.16, 16.14), stationAccentMat);
  roofStationTrim.position.set(0, 5.88, -5.5);
  roofStationTrim.rotation.x = 0.02;
  surface.add(roof, roofSkylight, roofRedTrim, roofStationTrim);

  for (const lx of [-4.8, 0, 4.8]) {
    const canopyLed = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 13.8), whiteLedMat);
    canopyLed.position.set(lx, 6.1, -5.5);
    surface.add(canopyLed);
  }
  for (const sx of [-7.8, 7.8]) {
    for (const sz of [-12.5, -7.5, -2.5, 2.5]) {
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(isSanFrancisco ? 0.68 : 0.42, 6.2, isSanFrancisco ? 0.68 : 0.42),
        isSanFrancisco ? stoneMat : steelMat,
      );
      col.position.set(sx, 3.1, sz);
      surface.add(col);
    }
    const glassWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 5.0, 14.5), glassMat);
    glassWall.position.set(sx, 2.7, -5.0);
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 14.5), steelMat);
    railTop.position.set(sx, 1.3, -5.0);
    surface.add(glassWall, railTop);
  }

  const signMat = createMetroSignMaterial(
    '#dc2626',
    '#ffffff',
    `METRO DE QUITO · ${st.name.replace(/^Metro\s+/i, '').toUpperCase()}`,
    'LÍNEA 1 · ACCESO SUBTERRÁNEO ↓',
    0xdc2626,
    '#ffffff',
  );
  const nameBar = new THREE.Mesh(new THREE.BoxGeometry(14.2, 1.35, 0.4), signMat);
  nameBar.position.set(0, 5.2, 2.85);
  surface.add(nameBar);

  // 10m zigzag "M" monolith totem
  const totem = new THREE.Mesh(new THREE.BoxGeometry(2.05, 10.0, 0.7), whiteArchMat);
  totem.position.set(9.6, 5.0, 2.6);
  const totemRedEdge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 10.02, 0.74), metroRedBrand);
  totemRedEdge.position.set(8.56, 5.0, 2.6);
  const logoMat = createMetroLogoMaterial();
  const logoF = new THREE.Mesh(new THREE.PlaneGeometry(1.82, 1.82), logoMat);
  logoF.position.set(9.6, 8.65, 2.97);
  const logoB = logoF.clone();
  logoB.rotation.y = Math.PI;
  logoB.position.z = 2.23;
  const totemPlaque = new THREE.Mesh(
    new THREE.BoxGeometry(1.88, 1.05, 0.74),
    createMetroSignMaterial('#0f172a', '#ef4444', 'METRO', 'LÍNEA 1', 0x0f172a, '#ffffff'),
  );
  totemPlaque.position.set(9.6, 6.2, 2.6);
  const totemStrip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 7.6, 0.74), whiteLedMat);
  totemStrip.position.set(10.62, 3.85, 2.6);
  surface.add(totem, totemRedEdge, logoF, logoB, totemPlaque, totemStrip);

  // 2) Enclosed 9.2m-wide 26m Escalator Atrium with live scrolling steps
  const platformDrop = Math.abs(METRO_TUNNEL_DEPTH + 0.85);
  const slopeLen = Math.hypot(RAMP_RUN, platformDrop);
  const slopePitch = Math.atan2(platformDrop, RAMP_RUN);
  const midZ = -1.0 - RAMP_RUN * 0.5;
  const midY = -platformDrop * 0.5;
  const escTunnelMat = new THREE.MeshStandardMaterial({ color: isSanFrancisco ? 0x3b1d4a : 0x1e293b, roughness: 0.88, metalness: 0.08 });

  // Right-handed coords: negative rotation.x pitches the -Z end DOWN into the ground.
  const rampFloor = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.48, slopeLen + 1.6), darkShaftMat);
  rampFloor.name = 'MetroRampFloor';
  rampFloor.position.set(0, midY - 0.28, midZ);
  rampFloor.rotation.x = -slopePitch;
  surface.add(rampFloor);

  // Start enclosed underground tunnel shell strictly below street level (y <= -0.25)
  const tunnelStartS = 11.5;
  const tunnelEndS = slopeLen + 1.2;
  const tunnelSlopeLen = Math.max(4.0, tunnelEndS - tunnelStartS);
  const tunnelMidS = tunnelStartS + tunnelSlopeLen * 0.5;
  const tunnelMidZ = -1.0 - tunnelMidS * Math.cos(slopePitch);
  const tunnelMidY = -tunnelMidS * Math.sin(slopePitch);

  const rampCeiling = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.52, tunnelSlopeLen), escTunnelMat);
  rampCeiling.name = 'MetroRampCeiling';
  rampCeiling.position.set(0, tunnelMidY + 4.95, tunnelMidZ);
  rampCeiling.rotation.x = -slopePitch;
  surface.add(rampCeiling);

  // Open-air upper stairwell retaining walls kept flush below street curb (top at y = -0.02)
  const upperRun = tunnelStartS * Math.cos(slopePitch);
  for (const sx of [-4.7, 4.7]) {
    const retainWall = new THREE.Mesh(new THREE.BoxGeometry(0.42, 6.2, upperRun), stationColorMat);
    retainWall.name = 'MetroStairRetainWall';
    retainWall.position.set(sx, -3.12, -1.0 - upperRun * 0.5);
    surface.add(retainWall);

    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.42, 5.4, tunnelSlopeLen), stationColorMat);
    sideWall.name = 'MetroTunnelSideWall';
    sideWall.position.set(sx, tunnelMidY + 2.45, tunnelMidZ);
    sideWall.rotation.x = -slopePitch;
    const sideUpper = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.0, tunnelSlopeLen), escTunnelMat);
    sideUpper.name = 'MetroTunnelSideUpper';
    sideUpper.position.set(sx, tunnelMidY + 4.45, tunnelMidZ);
    sideUpper.rotation.x = -slopePitch;
    const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.4, tunnelSlopeLen), stationAccentMat);
    sideTrim.name = 'MetroTunnelSideTrim';
    sideTrim.position.set(sx, tunnelMidY + 3.65, tunnelMidZ);
    sideTrim.rotation.x = -slopePitch;
    surface.add(sideWall, sideUpper, sideTrim);
  }
  for (let l = 0; l < 8; l++) {
    const frac = (l + 0.5) / 8;
    if (frac < 0.4) continue;
    const tubeLed = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.16, 0.4), whiteLedMat);
    tubeLed.position.set(0, -frac * platformDrop + 4.45, -1.0 - frac * RAMP_RUN);
    surface.add(tubeLed);
  }
  const stepNosingMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  for (let s = 0; s < ESCALATOR_STEPS; s++) {
    const frac = s / (ESCALATOR_STEPS - 1);
    const sy = -frac * platformDrop - 0.1;
    const sz = -1.0 - frac * RAMP_RUN;
    const stairStep = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.24, 0.72), graniteMat);
    stairStep.position.set(0, sy, sz);
    const nosing = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.04, 0.1), stepNosingMat);
    nosing.position.set(0, sy + 0.12, sz - 0.31);
    surface.add(stairStep, nosing);
  }

  const escStepGeo = new THREE.BoxGeometry(2.35, 0.22, 0.68);
  const escDownMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.3, metalness: 0.72 });
  const escUpMat = new THREE.MeshStandardMaterial({ color: 0xdcfce7, roughness: 0.3, metalness: 0.72 });
  const escalatorStepsDown = new THREE.InstancedMesh(escStepGeo, escDownMat, ESCALATOR_STEPS);
  const escalatorStepsUp = new THREE.InstancedMesh(escStepGeo, escUpMat, ESCALATOR_STEPS);
  surface.add(escalatorStepsDown, escalatorStepsUp);

  for (const bx of [-4.25, -1.7, 1.7, 4.25]) {
    const balustrade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, slopeLen), glassMat);
    balustrade.name = 'MetroBalustrade';
    balustrade.position.set(bx, midY + 0.55, midZ);
    balustrade.rotation.x = -slopePitch;
    const handrail = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.11, slopeLen), darkSteelMat);
    handrail.name = 'MetroHandrail';
    handrail.position.set(bx, midY + 1.12, midZ);
    handrail.rotation.x = -slopePitch;
    surface.add(balustrade, handrail);
  }
  const downEscBoard = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 0.12), createMetroSignMaterial('#0f172a', '#38bdf8', 'BAJAR ↓', 'ANDÉN', 0x38bdf8, '#e0f2fe'));
  downEscBoard.position.set(3.0, 3.25, -1.1);
  const upEscBoard = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 0.12), createMetroSignMaterial('#0f172a', '#22c55e', 'SUBIR ↑', 'SALIDA', 0x22c55e, '#dcfce7'));
  upEscBoard.position.set(-3.0, 3.25, -1.1);
  surface.add(downEscBoard, upEscBoard);

  // Subtle comb-plate light strips at top of escalators
  const downComb = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.05, 0.2), cyanLedMat);
  downComb.position.set(3.0, 0.03, -0.95);
  const upComb = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.05, 0.2), greenLedMat);
  upComb.position.set(-3.0, 0.03, -0.95);
  surface.add(downComb, upComb);
  g.add(surface);

  // 3) Real-Scale 28m x 64m x 9.5m Open Twin-Track Hall (center lx=-7.8, lz=-59.0)
  const chamber = new THREE.Group();
  chamber.name = `MetroSubterraneanChamber_${st.id}`;
  chamber.position.set(-7.8, METRO_TUNNEL_DEPTH, -59.0);

  const chamberLen = 64;
  const chamberHalfW = 14.0;
  const chamberH = 9.5;
  const platformH = 0.85;
  const trackPitHalfW = 3.4;

  const upperSoffitHex = isSanFrancisco ? 0x6b1d32 : isLaCarolina ? 0x115e59 : st.id === 'el_recreo' ? 0x1e3a8a : 0x334155;
  const ceilingHex = isSanFrancisco ? 0x2e1f3a : 0x1e293b;
  const wallTileHex = isSanFrancisco ? 0xfacc15 : isLaCarolina ? 0x14b8a6 : st.id === 'el_recreo' ? 0x2563eb : 0xf1f5f9;
  const soffitMat = new THREE.MeshStandardMaterial({ color: upperSoffitHex, roughness: 0.72, metalness: 0.08 });
  const ceilingMat = new THREE.MeshStandardMaterial({ color: ceilingHex, roughness: 0.86, metalness: 0.08 });
  const wallTileMat = new THREE.MeshStandardMaterial({ color: wallTileHex, roughness: 0.36, metalness: 0.14 });
  const warmPlatformMat = new THREE.MeshStandardMaterial({ color: 0xbcb6aa, roughness: 0.78, metalness: 0.06 });
  const copingMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.15 });
  const pillarConcreteMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78, metalness: 0.12 });
  const ballastMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.95, metalness: 0.05 });
  const warningEdgeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

  const ceilingSlab = new THREE.Mesh(new THREE.BoxGeometry(chamberHalfW * 2 + 1.4, 0.65, chamberLen + 1.4), ceilingMat);
  ceilingSlab.position.set(0, chamberH + 0.32, 0);
  chamber.add(ceilingSlab);

  const trackSlab = new THREE.Mesh(new THREE.BoxGeometry(chamberHalfW * 2 + 1.2, 0.42, chamberLen + 1.2), ballastMat);
  trackSlab.position.y = -0.21;
  const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.24, metalness: 0.9 });
  const centerCurb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, chamberLen), darkSteelMat);
  centerCurb.position.set(0, 0.11, 0);
  chamber.add(trackSlab, centerCurb);

  for (const trackOffset of [-1.95, 1.95]) {
    for (const railSide of [-0.72, 0.72]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.15, chamberLen), railMat);
      rail.position.set(trackOffset + railSide, 0.13, 0);
      chamber.add(rail);
    }
    const catenary = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, chamberLen), steelMat);
    catenary.position.set(trackOffset, 4.95, 0);
    chamber.add(catenary);
    const sCount = 32;
    const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(2.05, 0.1, 0.24), concreteMat, sCount);
    const dm = new THREE.Object3D();
    for (let s = 0; s < sCount; s++) {
      dm.position.set(trackOffset, 0.05, -chamberLen * 0.5 + 1.0 + (s / (sCount - 1)) * (chamberLen - 2.0));
      dm.updateMatrix();
      sleepers.setMatrixAt(s, dm.matrix);
    }
    sleepers.instanceMatrix.needsUpdate = true;
    chamber.add(sleepers);
  }

  for (let rz = -27; rz <= 27; rz += 9) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(chamberHalfW * 2 - 0.4, 0.56, 0.68), soffitMat);
    beam.position.set(0, chamberH - 0.28, rz);
    chamber.add(beam);
  }
  for (const lx of [-10.5, -6.5, -2.1, 2.1, 6.5, 10.5]) {
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, chamberLen - 2), whiteLedMat);
    ledStrip.position.set(lx, chamberH - 0.6, 0);
    chamber.add(ledStrip);
  }

  const mezzDeck = new THREE.Mesh(new THREE.BoxGeometry(chamberHalfW * 2 - 0.4, 0.6, 4.8), concreteMat);
  mezzDeck.position.set(0, 5.8, -19.0);
  const mezzGlassF = new THREE.Mesh(new THREE.BoxGeometry(chamberHalfW * 2 - 0.8, 1.25, 0.12), glassMat);
  mezzGlassF.position.set(0, 6.72, -16.65);
  const mezzRail = new THREE.Mesh(new THREE.BoxGeometry(chamberHalfW * 2 - 0.8, 0.12, 0.18), steelMat);
  mezzRail.position.set(0, 7.36, -16.65);
  chamber.add(mezzDeck, mezzGlassF, mezzRail);

  for (const ez of [-chamberLen * 0.5, chamberLen * 0.5]) {
    const isEscEnd = ez > 0;
    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(chamberHalfW - trackPitHalfW, chamberH, 0.72), soffitMat);
    leftWing.position.set(-(trackPitHalfW + (chamberHalfW - trackPitHalfW) * 0.5), chamberH * 0.5, ez);
    chamber.add(leftWing);
    if (!isEscEnd) {
      const rightWing = new THREE.Mesh(new THREE.BoxGeometry(chamberHalfW - trackPitHalfW, chamberH, 0.72), soffitMat);
      rightWing.position.set(trackPitHalfW + (chamberHalfW - trackPitHalfW) * 0.5, chamberH * 0.5, ez);
      chamber.add(rightWing);
    } else {
      const portalHeader = new THREE.Mesh(new THREE.BoxGeometry(chamberHalfW - trackPitHalfW, chamberH - 5.4, 0.72), soffitMat);
      portalHeader.position.set(trackPitHalfW + (chamberHalfW - trackPitHalfW) * 0.5, 5.4 + (chamberH - 5.4) * 0.5, ez);
      chamber.add(portalHeader);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(trackPitHalfW * 2 + 0.2, chamberH - 5.2, 0.72), ceilingMat);
    lintel.position.set(0, 5.2 + (chamberH - 5.2) * 0.5, ez);
    chamber.add(lintel);
  }

  // Pitch-dark subterranean tunnel collars sized strictly to trackPitHalfW*2 (6.8m) so walls never encroach on SALIDA A LA CALLE escalators
  const darkTunnelMat = new THREE.MeshStandardMaterial({ color: 0x05080f, roughness: 0.96, metalness: 0.04, side: THREE.DoubleSide });
  const darkCapMat = new THREE.MeshBasicMaterial({ color: 0x020408, side: THREE.DoubleSide });
  const darkRailMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.8 });
  const collarW = trackPitHalfW * 2;
  const collarWallThick = 0.24;
  const collarH = 5.4;
  for (const dir of [-1, 1] as const) {
    const collarLen = dir === 1 ? 34 : idx === 0 ? 36 : 8;
    const collar = new THREE.Group();
    collar.name = 'MetroDarkTunnelEnd';
    collar.position.set(0, 0, dir * (chamberLen * 0.5 + collarLen * 0.5));

    const cCeiling = new THREE.Mesh(new THREE.BoxGeometry(collarW, 0.36, collarLen), darkTunnelMat);
    cCeiling.position.y = collarH;
    const cFloor = new THREE.Mesh(new THREE.BoxGeometry(collarW, 0.36, collarLen), darkTunnelMat);
    cFloor.position.y = -0.18;
    const cLeft = new THREE.Mesh(new THREE.BoxGeometry(collarWallThick, collarH + 0.4, collarLen), darkTunnelMat);
    cLeft.position.set(-(collarW * 0.5 - collarWallThick * 0.5), collarH * 0.5, 0);
    const cRight = new THREE.Mesh(new THREE.BoxGeometry(collarWallThick, collarH + 0.4, collarLen), darkTunnelMat);
    cRight.position.set(collarW * 0.5 - collarWallThick * 0.5, collarH * 0.5, 0);
    collar.add(cCeiling, cFloor, cLeft, cRight);

    for (const trackOffset of [-1.95, 1.95]) {
      for (const rx of [-0.72, 0.72]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, collarLen), darkRailMat);
        rail.position.set(trackOffset + rx, 0.13, 0);
        collar.add(rail);
      }
      const wire = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, collarLen), darkRailMat);
      wire.position.set(trackOffset, 4.92, 0);
      collar.add(wire);
    }

    const isTerminalDeadEnd = (idx === 0 && dir === -1) || (idx === METRO_STATIONS.length - 1 && dir === 1);
    if (isTerminalDeadEnd) {
      const cap = new THREE.Mesh(new THREE.PlaneGeometry(collarW, 5.6), darkCapMat);
      cap.name = 'MetroDarkTunnelCap';
      cap.position.set(0, collarH * 0.5, dir * (collarLen * 0.5 - 0.1));
      collar.add(cap);
    }
    chamber.add(collar);
  }

  const arrivalBoard = createDynamicArrivalBoard(
    'PRÓXIMO TREN · LÍNEA 1',
    `${st.name.toUpperCase()} · EN RUTA`,
    '#facc15',
  );
  const routeMapMat = createMetroRouteMapMaterial(idx);

  for (const side of [-1, 1]) {
    const platW = chamberHalfW - trackPitHalfW;
    const plat = new THREE.Mesh(new THREE.BoxGeometry(platW, platformH, chamberLen), warmPlatformMat);
    plat.position.set(side * (trackPitHalfW + platW * 0.5), platformH * 0.5, 0);
    const coping = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, chamberLen), copingMat);
    coping.position.set(side * (trackPitHalfW + 0.23), platformH + 0.025, 0);
    const tactile = markDynamic(new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.055, chamberLen), warningEdgeMat));
    tactile.position.set(side * (trackPitHalfW + 0.78), platformH + 0.028, 0);
    chamber.add(plat, coping, tactile);

    const wallX = side * (chamberHalfW - 0.2);
    const dado = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.5, chamberLen), darkSteelMat);
    dado.position.set(wallX, platformH + 0.75, 0);
    const ceramicBand = new THREE.Mesh(new THREE.BoxGeometry(0.38, 3.3, chamberLen), wallTileMat);
    ceramicBand.position.set(wallX, platformH + 3.15, 0);
    const trimLine = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.24, chamberLen), metroRedBrand);
    trimLine.position.set(wallX, platformH + 4.92, 0);
    const upperSoffit = new THREE.Mesh(new THREE.BoxGeometry(0.4, chamberH - (platformH + 5.04), chamberLen), soffitMat);
    upperSoffit.position.set(wallX, platformH + 5.04 + (chamberH - (platformH + 5.04)) * 0.5, 0);
    const outerBacking = new THREE.Mesh(new THREE.BoxGeometry(0.26, chamberH, chamberLen), ceilingMat);
    outerBacking.position.set(wallX + side * 0.24, chamberH * 0.5, 0);
    chamber.add(dado, ceramicBand, trimLine, upperSoffit, outerBacking);

    // Backlit Línea 1 route map panel on platform wall
    const mapPanel = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 1.45), routeMapMat);
    mapPanel.position.set(wallX - side * 0.42, platformH + 3.15, -8);
    mapPanel.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    chamber.add(mapPanel);

    for (const cz of [-22, -11, 0, 11, 22]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.72, chamberH - platformH, 16), pillarConcreteMat);
      col.position.set(side * 9.2, platformH + (chamberH - platformH) * 0.5, cz);
      const colBase = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.84, 0.48, 16), darkSteelMat);
      colBase.position.set(side * 9.2, platformH + 0.24, cz);
      const colRing = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.28, 16), metroRedBrand);
      colRing.position.set(side * 9.2, platformH + 2.9, cz);
      chamber.add(col, colBase, colRing);
    }

    const wallSignMat = createMetroSignMaterial('#0f172a', accentCss, st.name.toUpperCase(), 'METRO DE QUITO · LÍNEA 1', st.accentHex);
    for (const sz of [-16, 0, 16]) {
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.0, 5.4), wallSignMat);
      plaque.position.set(wallX - side * 0.24, platformH + 3.15, sz);
      chamber.add(plaque);
    }

    for (const bz of [-14, 2, 16]) {
      const board = markDynamic(new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.94, 0.26), arrivalBoard.material));
      board.position.set(side * 6.0, platformH + 4.9, bz);
      for (const rx of [-1.45, 1.45]) {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 3.3, 6), steelMat);
        rod.position.set(side * 6.0 + rx, platformH + 6.9, bz);
        chamber.add(rod);
      }
      chamber.add(board);
    }

    for (const bz of [-16, -4, 8]) {
      const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.1, 3.2), steelMat);
      benchSeat.position.set(side * 11.4, platformH + 0.5, bz);
      const benchBack = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.58, 3.2), steelMat);
      benchBack.position.set(side * 11.82, platformH + 0.78, bz);
      const legA = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.48, 0.14), darkSteelMat);
      legA.position.set(side * 11.4, platformH + 0.24, bz - 1.25);
      const legB = legA.clone();
      legB.position.z = bz + 1.25;
      chamber.add(benchSeat, benchBack, legA, legB);
    }
  }

  // Emergency SOS blue pillar on right platform
  const sosPillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.3, 0.45), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 }));
  sosPillar.position.set(12.2, platformH + 1.15, -2.0);
  const sosLamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), cyanLedMat);
  sosLamp.position.set(12.2, platformH + 2.45, -2.0);
  chamber.add(sosPillar, sosLamp);

  // Boletería booth + 2 self-service Tarjeta Ciudad kiosks near escalator landing
  const booth = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.8, 2.4), whiteArchMat);
  booth.position.set(12.0, platformH + 1.4, 24.5);
  const boothGlass = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.3, 1.9), glassMat);
  boothGlass.position.set(10.38, platformH + 1.75, 24.5);
  chamber.add(booth, boothGlass);
  const kioskSignMat = createMetroSignMaterial('#0f172a', '#38bdf8', 'TARJETA CIUDAD', 'RECARGA · $0.45', 0x0284c7, '#e0f2fe');
  for (const kz of [18.5, 20.6]) {
    const kiosk = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.9, 0.85), darkSteelMat);
    kiosk.position.set(12.8, platformH + 0.95, kz);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.36), kioskSignMat);
    screen.position.set(12.42, platformH + 1.45, kz);
    screen.rotation.y = -Math.PI / 2;
    chamber.add(kiosk, screen);
  }

  // 4 animated Tarjeta Ciudad turnstiles with swinging glass barriers
  const turnstileFlaps: THREE.Mesh[] = [];
  const turnstileLeds: THREE.MeshBasicMaterial[] = [];
  for (let t = 0; t < 4; t++) {
    const tx = 4.6 + t * 1.95;
    const gateBody = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.05, 1.25), steelMat);
    gateBody.position.set(tx, platformH + 0.525, 25.5);
    const ledMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    turnstileLeds.push(ledMat);
    const readerLed = markDynamic(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.28), ledMat));
    readerLed.position.set(tx, platformH + 1.08, 25.95);
    const flapPivot = markDynamic(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.82, 0.06), glassMat));
    flapPivot.position.set(tx + 0.56, platformH + 0.56, 25.5);
    turnstileFlaps.push(flapPivot);
    chamber.add(gateBody, readerLed, flapPivot);
  }

  const exitSign = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 1.08, 0.28),
    createMetroSignMaterial('#065f46', '#34d399', 'SALIDA A LA CALLE', 'ESCALERAS · SUBIR ↑', 0x10b981, '#ecfdf5'),
  );
  exitSign.position.set(7.8, platformH + 4.65, 30.8);
  const exitGlowStrip = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.09, 1.0), greenLedMat);
  exitGlowStrip.position.set(7.8, platformH + 0.045, 30.2);
  chamber.add(exitSign, exitGlowStrip);

  // Waiting commuters with subtle animation
  const commuters: THREE.Group[] = [];
  const commSpots: Array<[number, number, number]> = [
    [6.2, -5.5, 0x1d4ed8],
    [6.6, 6.2, 0xdc2626],
    [-6.2, -8.5, 0x059669],
    [-6.5, 4.1, 0x7c3aed],
  ];
  for (const [cx, cz, coatHex] of commSpots) {
    const person = new THREE.Group();
    const coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.75 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd8a47f, roughness: 0.65 });
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.8, 0.2), darkSteelMat);
    legs.position.y = 0.4;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.6, 0.24), coatMat);
    torso.position.y = 1.1;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), skinMat);
    head.position.y = 1.56;
    person.add(legs, torso, head);
    person.position.set(cx, platformH, cz);
    person.rotation.y = cx > 0 ? -Math.PI / 2 : Math.PI / 2;
    chamber.add(markDynamic(person));
    commuters.push(person);
  }

  g.add(chamber);

  const rig: MetroStationRig = {
    group: g,
    turnstileFlaps,
    turnstileLeds,
    warningEdgeMat,
    arrivalBoard,
    escalatorStepsDown,
    escalatorStepsUp,
    commuters,
    stepCount: ESCALATOR_STEPS,
    platformDrop,
    rampRun: RAMP_RUN,
  };
  updateEscalatorSteps(rig, 0);
  return rig;
}
