#!/usr/bin/env node
/**
 * Procedural Sculpted PBR GLB Generator for Crónicas de Carondelet.
 *
 * Builds 8 ultra-detailed, multi-part, baked-PBR glTF 2.0 vehicle models:
 *   1. TaxiQuito_HD           (Yellow Quito sedan with sloped hood, cabin, interior, checkered trim, TAXI sign)
 *   2. Camioneta4x4_HD        (Andean 4x4 double-cab pickup with bullbar, roof rack + spotlights, roll-bar, spare wheel)
 *   3. ChivaRumbera_HD        (Festive Ecuadorian open-air party bus with benches, railings, tricolor livery, bulbs, roof rack)
 *   4. HelicopteroTricolor_HD (Aerodynamic teardrop fuselage, bubble cockpit, skids, 4-blade HELI_ROTOR, tricolor tail)
 *   5. CocheMadera_HD         (Fiestas de Quito handcrafted wooden soapbox racer with steering rope, roll-bar, tricolor flag)
 *   6. MotoEcuatoriana_HD     (Street/touring motorcycle with trellis frame, sculpted red/black tank, LED cowl, finned engine, chrome exhaust)
 *   7. LanchaCostera_HD       (Ecuadorian coastal/Galápagos fiberglass V-hull speedboat with wrap windshield, console, bimini, outboard motor)
 *   8. BicicletaUrbana_HD     (Andean road/MTB bicycle with diamond aluminum frame, suspension fork, crankset, disc-brake spoked wheels, pannier rack)
 *
 * Coordinate convention:
 *   +Z = forward, +Y = up, Y = 0 at ground contact (tire/skid bottom).
 *   Wheel sub-nodes (Wheel_FL, Wheel_FR, Wheel_RL, Wheel_RR) have local origin at axle center for X-axis spin.
 *   Helicopter main rotor sub-node is named `HELI_ROTOR` with local origin at mast center for Y-axis spin.
 *
 * Compresses output with `npx --yes gltfpack -cc -kn -km` into:
 *   assets/models/pack_ecuador_hd_vehicles.glb
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { writeFileSync, statSync, unlinkSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const OUT_DIR = resolve(ROOT, 'assets/models');
const RAW_PATH = resolve(OUT_DIR, '.tmp_pack_ecuador_hd_vehicles_raw.glb');
const OUT_PATH = resolve(OUT_DIR, 'pack_ecuador_hd_vehicles.glb');

// ============================================================================
// 1. BAKED PBR MATERIAL REGISTRY
// ============================================================================

function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function hexToLinearRGBA(hex, alpha = 1.0) {
  const r = ((hex >> 16) & 0xff) / 255;
  const g = ((hex >> 8) & 0xff) / 255;
  const b = (hex & 0xff) / 255;
  return [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b), alpha];
}

const MAT_DEFS = {
  Paint_TaxiYellow:     { color: 0xfacc15, metallic: 0.36, roughness: 0.22 },
  Paint_PickupBlue:     { color: 0x0f5ea8, metallic: 0.56, roughness: 0.22 },
  Paint_WhiteGloss:     { color: 0xf1f5f9, metallic: 0.22, roughness: 0.24 },
  Paint_Navy:           { color: 0x0f2447, metallic: 0.45, roughness: 0.26 },
  Paint_EcuadorYellow:  { color: 0xfacc15, metallic: 0.26, roughness: 0.26 },
  Paint_EcuadorBlue:    { color: 0x1d4ed8, metallic: 0.28, roughness: 0.26 },
  Paint_EcuadorRed:     { color: 0xdc2626, metallic: 0.30, roughness: 0.25 },
  Paint_MotoRed:        { color: 0xb91c1c, metallic: 0.64, roughness: 0.18 },
  Paint_BoatGold:       { color: 0xd97706, metallic: 0.62, roughness: 0.24 },
  Paint_BikeEmerald:    { color: 0x0d9488, metallic: 0.56, roughness: 0.22 },
  Engine_DarkMetal:     { color: 0x334155, metallic: 0.78, roughness: 0.36 },
  Seat_BlackLeather:    { color: 0x1a1d24, metallic: 0.06, roughness: 0.58 },
  Cushion_Cream:        { color: 0xf3eee3, metallic: 0.02, roughness: 0.76 },
  Glass_Tinted:         { color: 0x162b42, alpha: 0.44, metallic: 0.15, roughness: 0.06, blend: true, doubleSided: true },
  Glass_Cockpit:        { color: 0x1a3854, alpha: 0.36, metallic: 0.12, roughness: 0.05, blend: true, doubleSided: true },
  Chrome_Mirror:        { color: 0xe2e8f0, metallic: 0.96, roughness: 0.09 },
  Alloy_Rim:            { color: 0xcbd5e1, metallic: 0.88, roughness: 0.20 },
  Brake_Disc:           { color: 0x94a3b8, metallic: 0.86, roughness: 0.32 },
  Brake_Caliper:        { color: 0xdc2626, metallic: 0.40, roughness: 0.34 },
  Rubber_Tire:          { color: 0x181a1f, metallic: 0.04, roughness: 0.88 },
  Trim_DarkPlastic:     { color: 0x1f252e, metallic: 0.14, roughness: 0.62 },
  Interior_Fabric:      { color: 0x2b3240, metallic: 0.00, roughness: 0.88 },
  Interior_Leather:     { color: 0x5c331c, metallic: 0.05, roughness: 0.60 },
  Wood_Pine:            { color: 0xc88d4b, metallic: 0.00, roughness: 0.72 },
  Wood_DarkOak:         { color: 0x6b3e1b, metallic: 0.00, roughness: 0.68 },
  Emissive_Headlight:   { color: 0xfffbeb, metallic: 0.10, roughness: 0.12, emissive: [1.0, 0.95, 0.75] },
  Emissive_Taillight:   { color: 0xdc2626, metallic: 0.10, roughness: 0.18, emissive: [0.85, 0.07, 0.07] },
  Emissive_Amber:       { color: 0xf59e0b, metallic: 0.10, roughness: 0.20, emissive: [0.95, 0.55, 0.05] },
  Emissive_TaxiSign:    { color: 0xfef08a, metallic: 0.05, roughness: 0.22, emissive: [1.0, 0.88, 0.30] },
  Emissive_BulbWarm:    { color: 0xfde047, metallic: 0.05, roughness: 0.20, emissive: [1.0, 0.84, 0.22] },
  Emissive_BulbCyan:    { color: 0x38bdf8, metallic: 0.05, roughness: 0.20, emissive: [0.18, 0.82, 1.0] },
  Emissive_BulbMagenta: { color: 0xf43f5e, metallic: 0.05, roughness: 0.20, emissive: [1.0, 0.18, 0.42] },
  Emissive_NavGreen:    { color: 0x22c55e, metallic: 0.05, roughness: 0.20, emissive: [0.12, 0.95, 0.32] },
  Plate_Orange:         { color: 0xf97316, metallic: 0.10, roughness: 0.40 },
  Checker_Black:        { color: 0x111318, metallic: 0.12, roughness: 0.42 },
  Checker_White:        { color: 0xf8fafc, metallic: 0.10, roughness: 0.38 },
  Rotor_Carbon:         { color: 0x1e293b, metallic: 0.36, roughness: 0.36 },
  Rope_Hemp:            { color: 0xb89b6a, metallic: 0.00, roughness: 0.92 },
};

const MAT_NAMES = Object.keys(MAT_DEFS);
const MAT_INDEX = new Map(MAT_NAMES.map((name, i) => [name, i]));

// ============================================================================
// 2. GEOMETRY SCULPTING TOOLKIT
// ============================================================================

function normalizeGeo(rawGeo) {
  let g = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  if (!g.getAttribute('normal')) {
    g.computeVertexNormals();
  }
  // Keep only position and normal so mergeGeometries never fails on mismatched uv/tangent attributes
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', g.getAttribute('position').clone());
  out.setAttribute('normal', g.getAttribute('normal').clone());
  g.dispose();
  return out;
}

function transformGeo(geo, { pos, rot, scale } = {}) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  if (rot) q.setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'XYZ'));
  const p = pos ? new THREE.Vector3(pos[0], pos[1], pos[2]) : new THREE.Vector3();
  const s = scale ? new THREE.Vector3(scale[0], scale[1], scale[2]) : new THREE.Vector3(1, 1, 1);
  m.compose(p, q, s);
  geo.applyMatrix4(m);
  return geo;
}

/**
 * Collector that accumulates geometries grouped by material name inside a logical node,
 * so each node exports minimal draw calls with clean baked PBR materials.
 */
class PartCollector {
  constructor(name, translation = [0, 0, 0]) {
    this.name = name;
    this.translation = translation;
    this.buckets = new Map(); // matName -> THREE.BufferGeometry[]
    this.children = [];
  }

  add(matName, geo, xform) {
    if (!MAT_INDEX.has(matName)) throw new Error(`Unknown material: ${matName}`);
    const g = normalizeGeo(geo);
    if (xform) transformGeo(g, xform);
    let list = this.buckets.get(matName);
    if (!list) {
      list = [];
      this.buckets.set(matName, list);
    }
    list.push(g);
    return this;
  }

  addBox(matName, w, h, d, xform) {
    return this.add(matName, new THREE.BoxGeometry(w, h, d), xform);
  }

  addCyl(matName, rTop, rBot, h, segs = 16, xform) {
    return this.add(matName, new THREE.CylinderGeometry(rTop, rBot, h, segs), xform);
  }

  addSphere(matName, r, wSeg = 14, hSeg = 10, xform) {
    return this.add(matName, new THREE.SphereGeometry(r, wSeg, hSeg), xform);
  }

  addTube(matName, pts, radius, tubSeg = 12, radSeg = 6) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const geo = new THREE.TubeGeometry(curve, tubSeg, radius, radSeg, false);
    return this.add(matName, geo);
  }

  addStraightPipe(matName, p1, p2, radius, segs = 8) {
    const a = new THREE.Vector3(...p1);
    const b = new THREE.Vector3(...p2);
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 1e-5) return this;
    const geo = new THREE.CylinderGeometry(radius, radius, len, segs);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1));
    geo.applyMatrix4(m);
    return this.add(matName, geo);
  }

  child(name, translation = [0, 0, 0]) {
    const c = new PartCollector(name, translation);
    this.children.push(c);
    return c;
  }
}

/**
 * Creates a smooth lofted mesh from an array of cross-section stations along Z.
 * Each station: { z: number, pts: Array<[x, y]> } in CCW order when looking from +Z toward -Z.
 * All stations must have the same number of points.
 */
function createLoft(stations, { capFront = true, capBack = true } = {}) {
  const numS = stations.length;
  const numP = stations[0].pts.length;
  const positions = [];
  const indices = [];

  for (let s = 0; s < numS; s++) {
    const { z, pts } = stations[s];
    for (let p = 0; p < numP; p++) {
      positions.push(pts[p][0], pts[p][1], z);
    }
  }

  for (let s = 0; s < numS - 1; s++) {
    for (let p = 0; p < numP; p++) {
      const pNext = (p + 1) % numP;
      const a = s * numP + p;
      const b = s * numP + pNext;
      const c = (s + 1) * numP + pNext;
      const d = (s + 1) * numP + p;
      // Stations ordered from -Z to +Z -> outward winding
      indices.push(a, c, b, a, d, c);
    }
  }

  const sideGeo = new THREE.BufferGeometry();
  sideGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  sideGeo.setIndex(indices);
  sideGeo.computeVertexNormals();

  const parts = [normalizeGeo(sideGeo)];
  sideGeo.dispose();

  const makeCap = (station, flip) => {
    const { z, pts } = station;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x; cy += y; }
    cx /= pts.length;
    cy /= pts.length;
    const cPos = [cx, cy, z];
    for (const [x, y] of pts) cPos.push(x, y, z);
    const cIdx = [];
    for (let p = 0; p < pts.length; p++) {
      const pNext = (p + 1) % pts.length;
      if (flip) cIdx.push(0, 1 + pNext, 1 + p);
      else cIdx.push(0, 1 + p, 1 + pNext);
    }
    const cap = new THREE.BufferGeometry();
    cap.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
    cap.setIndex(cIdx);
    cap.computeVertexNormals();
    parts.push(normalizeGeo(cap));
    cap.dispose();
  };

  if (capBack) makeCap(stations[0], true);
  if (capFront) makeCap(stations[numS - 1], false);

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Helper to create a symmetric rounded cross-section loop of 12 points for car/bus bodies.
 * Returns 12 CCW points [x, y] given half-width at bottom, mid, top, and y-levels.
 */
function roundedRectProfile(wBot, wMid, wTop, yBot, yMid, yTop, chamfer = 0.08) {
  return [
    [wBot - chamfer, yBot],
    [wBot, yBot + chamfer],
    [wMid, yMid],
    [wTop, yTop - chamfer],
    [wTop - chamfer, yTop],
    [0, yTop + chamfer * 0.35],
    [-(wTop - chamfer), yTop],
    [-wTop, yTop - chamfer],
    [-wMid, yMid],
    [-wBot, yBot + chamfer],
    [-(wBot - chamfer), yBot],
    [0, yBot],
  ];
}

/**
 * Helper to create an elliptical cross-section loop of N points (for helicopter fuselage/tail).
 */
function ellipseProfile(rx, ry, cy, segs = 16, flatBottom = 0) {
  const pts = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const x = Math.cos(a) * rx;
    let y = cy + Math.sin(a) * ry;
    if (flatBottom > 0 && y < cy - ry * (1 - flatBottom)) {
      y = cy - ry * (1 - flatBottom);
    }
    pts.push([x, y]);
  }
  return pts;
}

/**
 * Beveled rounded box using ExtrudeGeometry along Z.
 */
function createBeveledBox(w, h, d, radius = 0.04, bevel = 0.025, curveSegs = 2) {
  const hw = w / 2 - bevel;
  const hh = h / 2 - bevel;
  const r = Math.min(radius, hw * 0.45, hh * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const depth = Math.max(0.005, d - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: curveSegs,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/**
 * Creates a detailed multi-part wheel inside a dedicated PartCollector centered at its axle (0,0,0).
 * Wheel axis is along X so rotating .rotation.x spins it forward along +Z.
 */
function buildDetailedWheel(parent, name, pos, {
  radius = 0.34,
  width = 0.24,
  spokes = 5,
  rimColor = 'Alloy_Rim',
  offroadLugs = false,
  dual = false,
  wooden = false,
  brakeCaliper = true,
} = {}) {
  const wheel = parent.child(name, pos);
  const sideSign = pos[0] >= 0 ? 1 : -1;

  const addSingleTire = (offsetX, w) => {
    // Sculpted tire profile via LatheGeometry (lathed around Y, then rotated Z by PI/2 so axle = X)
    const rOuter = radius;
    const rRim = radius * 0.60;
    const hw = w / 2;
    const pts = [
      new THREE.Vector2(rRim, -hw * 0.85),
      new THREE.Vector2(rOuter * 0.88, -hw),
      new THREE.Vector2(rOuter * 0.98, -hw * 0.88),
      new THREE.Vector2(rOuter, -hw * 0.55),
      new THREE.Vector2(rOuter, hw * 0.55),
      new THREE.Vector2(rOuter * 0.98, hw * 0.88),
      new THREE.Vector2(rOuter * 0.88, hw),
      new THREE.Vector2(rRim, hw * 0.85),
      new THREE.Vector2(rRim, -hw * 0.85),
    ];
    const tireGeo = new THREE.LatheGeometry(pts, 16);
    wheel.add('Rubber_Tire', tireGeo, { pos: [offsetX, 0, 0], rot: [0, 0, Math.PI / 2] });

    if (offroadLugs) {
      const lugCount = 12;
      for (let i = 0; i < lugCount; i++) {
        const a = (i / lugCount) * Math.PI * 2;
        const ly = Math.sin(a) * (rOuter - 0.005);
        const lz = Math.cos(a) * (rOuter - 0.005);
        wheel.addBox('Rubber_Tire', w * 0.86, 0.032, 0.065, {
          pos: [offsetX, ly, lz],
          rot: [-a, 0, 0],
        });
      }
    }
  };

  if (dual) {
    addSingleTire(-width * 0.54, width * 0.92);
    addSingleTire(width * 0.54, width * 0.92);
  } else {
    addSingleTire(0, width);
  }

  const rRim = radius * 0.62;
  const outerFaceX = sideSign * (dual ? width * 0.85 : width * 0.36);

  if (wooden) {
    // Handcrafted wooden disc wheel + steel ball-bearing hub
    wheel.addCyl('Wood_Pine', rRim * 1.04, rRim * 1.04, width * 0.82, 16, { rot: [0, 0, Math.PI / 2] });
    wheel.addCyl('Wood_DarkOak', rRim * 0.72, rRim * 0.72, width * 0.88, 12, { rot: [0, 0, Math.PI / 2] });
    wheel.addCyl('Alloy_Rim', rRim * 0.36, rRim * 0.36, width * 1.04, 12, { rot: [0, 0, Math.PI / 2] });
    wheel.addCyl('Chrome_Mirror', rRim * 0.16, rRim * 0.16, width * 1.18, 8, { rot: [0, 0, Math.PI / 2] });
    return wheel;
  }

  // Deep-dish alloy rim barrel
  const rimPts = [
    new THREE.Vector2(rRim * 0.82, -width * 0.36),
    new THREE.Vector2(rRim, -width * 0.38),
    new THREE.Vector2(rRim, width * 0.38),
    new THREE.Vector2(rRim * 0.85, width * 0.38),
    new THREE.Vector2(rRim * 0.82, width * 0.18),
    new THREE.Vector2(rRim * 0.82, -width * 0.36),
  ];
  wheel.add(rimColor, new THREE.LatheGeometry(rimPts, 14), { rot: [0, 0, Math.PI / 2] });

  // Center hubcap
  wheel.addCyl(rimColor, rRim * 0.30, rRim * 0.34, width * 0.42, 12, {
    pos: [outerFaceX * 0.45, 0, 0],
    rot: [0, 0, Math.PI / 2],
  });
  wheel.addCyl('Chrome_Mirror', rRim * 0.16, rRim * 0.16, width * 0.20, 10, {
    pos: [outerFaceX * 0.92, 0, 0],
    rot: [0, 0, Math.PI / 2],
  });

  // Sculpted alloy spokes
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const len = rRim * 0.78;
    const sy = Math.sin(a) * (len * 0.48);
    const sz = Math.cos(a) * (len * 0.48);
    wheel.addBox(rimColor, width * 0.22, 0.042 * (radius / 0.34), len, {
      pos: [outerFaceX * 0.65, sy, sz],
      rot: [-a, 0, 0],
    });
  }

  // Ventilated brake disc + caliper tucked inside
  if (brakeCaliper && !dual) {
    wheel.addCyl('Brake_Disc', rRim * 0.76, rRim * 0.76, 0.032, 16, {
      pos: [-sideSign * width * 0.08, 0, 0],
      rot: [0, 0, Math.PI / 2],
    });
    wheel.addBox('Brake_Caliper', 0.065, rRim * 0.42, rRim * 0.30, {
      pos: [-sideSign * width * 0.04, rRim * 0.25, rRim * 0.42],
    });
  }

  return wheel;
}

/**
 * Adds a curved fender flare arch over a wheel well.
 */
function addFenderFlare(parent, matName, x, y, z, radius, tubeR = 0.055, widthScale = 1.6) {
  const torus = new THREE.TorusGeometry(radius, tubeR, 6, 12, Math.PI * 1.08);
  parent.add(matName, torus, {
    pos: [x, y, z],
    rot: [0, Math.PI / 2, -0.04],
    scale: [1, 1, widthScale],
  });
}

/**
 * Adds a contoured car seat (cushion + backrest + headrest).
 */
function addBucketSeat(parent, matName, x, y, z, scale = 1.0) {
  parent.add(matName, createBeveledBox(0.46 * scale, 0.12 * scale, 0.48 * scale, 0.04, 0.02), {
    pos: [x, y, z],
  });
  parent.add(matName, createBeveledBox(0.44 * scale, 0.52 * scale, 0.11 * scale, 0.04, 0.02), {
    pos: [x, y + 0.28 * scale, z - 0.21 * scale],
    rot: [-0.22, 0, 0],
  });
  parent.add(matName, createBeveledBox(0.22 * scale, 0.16 * scale, 0.09 * scale, 0.04, 0.02), {
    pos: [x, y + 0.60 * scale, z - 0.27 * scale],
  });
}

// ============================================================================
// 3. VEHICLE 1: TAXI QUITO HD (Sculpted Yellow Sedan)
// ============================================================================

function buildTaxiQuitoHD() {
  const root = new PartCollector('TaxiQuito_HD');

  // --- Sculpted lower sedan body (sloped hood, sculpted flanks, tapered trunk) ---
  const lowerStations = [
    { z: -2.06, pts: roundedRectProfile(0.76, 0.84, 0.78, 0.34, 0.58, 0.86, 0.08) },
    { z: -1.85, pts: roundedRectProfile(0.84, 0.90, 0.84, 0.30, 0.62, 0.92, 0.08) },
    { z: -1.15, pts: roundedRectProfile(0.86, 0.92, 0.86, 0.28, 0.64, 0.94, 0.08) },
    { z:  0.85, pts: roundedRectProfile(0.86, 0.92, 0.86, 0.28, 0.62, 0.92, 0.08) },
    { z:  1.45, pts: roundedRectProfile(0.84, 0.90, 0.82, 0.29, 0.58, 0.84, 0.08) },
    { z:  1.92, pts: roundedRectProfile(0.78, 0.84, 0.75, 0.31, 0.54, 0.74, 0.08) },
    { z:  2.08, pts: roundedRectProfile(0.66, 0.72, 0.64, 0.35, 0.50, 0.66, 0.07) },
  ];
  root.add('Paint_TaxiYellow', createLoft(lowerStations));

  // Recessed dark wheel-well liners
  for (const sx of [-0.76, 0.76]) {
    for (const sz of [1.28, -1.26]) {
      root.addCyl('Trim_DarkPlastic', 0.39, 0.39, 0.28, 14, {
        pos: [sx, 0.36, sz],
        rot: [0, 0, Math.PI / 2],
      });
      addFenderFlare(root, 'Paint_TaxiYellow', sx + (sx > 0 ? 0.13 : -0.13), 0.35, sz, 0.385, 0.042, 1.3);
    }
  }

  // --- Sculpted roof & pillars ---
  const roofStations = [
    { z: -0.92, pts: roundedRectProfile(0.68, 0.70, 0.64, 1.41, 1.44, 1.48, 0.03) },
    { z: -0.10, pts: roundedRectProfile(0.71, 0.72, 0.66, 1.44, 1.47, 1.52, 0.03) },
    { z:  0.58, pts: roundedRectProfile(0.68, 0.70, 0.64, 1.41, 1.44, 1.48, 0.03) },
  ];
  root.add('Paint_TaxiYellow', createLoft(roofStations));

  // A, B, C pillars (angled struts connecting beltline to roof)
  for (const sx of [-1, 1]) {
    // A-pillar (raked windshield)
    root.addStraightPipe('Paint_TaxiYellow', [sx * 0.80, 0.90, 0.96], [sx * 0.67, 1.44, 0.52], 0.042, 8);
    // B-pillar (center door divider)
    root.addStraightPipe('Trim_DarkPlastic', [sx * 0.81, 0.90, -0.08], [sx * 0.69, 1.46, -0.10], 0.045, 8);
    // C-pillar (sloped rear)
    root.addStraightPipe('Paint_TaxiYellow', [sx * 0.80, 0.90, -1.32], [sx * 0.66, 1.43, -0.88], 0.062, 8);
  }

  // --- Curved Tinted Glass Greenhouse (shows interior cleanly!) ---
  const glassStations = [
    { z: -1.30, pts: roundedRectProfile(0.77, 0.76, 0.72, 0.90, 0.94, 0.98, 0.04) },
    { z: -0.88, pts: roundedRectProfile(0.78, 0.74, 0.66, 0.90, 1.18, 1.43, 0.05) },
    { z:  0.50, pts: roundedRectProfile(0.78, 0.74, 0.66, 0.90, 1.18, 1.43, 0.05) },
    { z:  0.96, pts: roundedRectProfile(0.77, 0.76, 0.70, 0.89, 0.94, 0.96, 0.04) },
  ];
  root.add('Glass_Tinted', createLoft(glassStations, { capFront: false, capBack: false }));

  // --- Visible Interior (Dashboard, Steering Wheel, 2 Front Seats, Rear Bench) ---
  root.add('Trim_DarkPlastic', createBeveledBox(1.42, 0.24, 0.36, 0.04, 0.02), { pos: [0, 0.94, 0.64] });
  // Steering wheel
  root.add('Trim_DarkPlastic', new THREE.TorusGeometry(0.15, 0.022, 8, 16), { pos: [-0.36, 1.06, 0.44], rot: [0.38, 0, 0] });
  root.addStraightPipe('Trim_DarkPlastic', [-0.36, 0.95, 0.62], [-0.36, 1.06, 0.44], 0.026, 8);
  // Front bucket seats
  addBucketSeat(root, 'Interior_Fabric', -0.36, 0.76, 0.08, 0.95);
  addBucketSeat(root, 'Interior_Fabric',  0.36, 0.76, 0.08, 0.95);
  // Rear bench
  root.add('Interior_Fabric', createBeveledBox(1.26, 0.14, 0.44, 0.04, 0.02), { pos: [0, 0.76, -0.68] });
  root.add('Interior_Fabric', createBeveledBox(1.26, 0.46, 0.12, 0.04, 0.02), { pos: [0, 1.02, -0.88], rot: [-0.22, 0, 0] });

  // --- Checkered Black & White Taxi Door Stripe ---
  for (const sx of [-1, 1]) {
    const xPos = sx * 0.915;
    for (let i = 0; i < 12; i++) {
      const cz = -0.84 + i * 0.15;
      root.addBox(i % 2 === 0 ? 'Checker_Black' : 'Checker_White', 0.025, 0.075, 0.148, { pos: [xPos, 0.73, cz] });
      root.addBox(i % 2 === 1 ? 'Checker_Black' : 'Checker_White', 0.025, 0.075, 0.148, { pos: [xPos, 0.655, cz] });
    }
    // Chrome door handles
    root.addBox('Chrome_Mirror', 0.04, 0.035, 0.13, { pos: [sx * 0.92, 0.83, 0.18] });
    root.addBox('Chrome_Mirror', 0.04, 0.035, 0.13, { pos: [sx * 0.92, 0.83, -0.58] });
    // Sculpted side mirrors
    root.addStraightPipe('Trim_DarkPlastic', [sx * 0.83, 0.93, 0.72], [sx * 0.99, 0.98, 0.68], 0.022, 6);
    root.add('Paint_TaxiYellow', createBeveledBox(0.16, 0.10, 0.11, 0.03, 0.015), { pos: [sx * 1.02, 1.00, 0.66] });
  }

  // --- Illuminated Roof TAXI Sign ---
  root.add('Trim_DarkPlastic', createBeveledBox(0.62, 0.05, 0.24, 0.02, 0.01), { pos: [0, 1.52, 0.06] });
  root.add('Emissive_TaxiSign', createBeveledBox(0.54, 0.16, 0.19, 0.03, 0.015), { pos: [0, 1.62, 0.06] });

  // --- Front Chrome Grille with Vertical Slats, Bumpers, Plates, Exhausts ---
  root.add('Trim_DarkPlastic', createBeveledBox(1.80, 0.22, 0.20, 0.05, 0.02), { pos: [0, 0.38, 2.04] });
  root.add('Trim_DarkPlastic', createBeveledBox(1.78, 0.22, 0.20, 0.05, 0.02), { pos: [0, 0.40, -2.02] });
  // Grille surround + 7 vertical chrome slats
  root.add('Chrome_Mirror', createBeveledBox(0.84, 0.21, 0.06, 0.03, 0.012), { pos: [0, 0.59, 2.06] });
  root.addBox('Trim_DarkPlastic', 0.76, 0.15, 0.05, { pos: [0, 0.59, 2.07] });
  for (let i = -3; i <= 3; i++) {
    root.addBox('Chrome_Mirror', 0.022, 0.15, 0.06, { pos: [i * 0.105, 0.59, 2.08] });
  }
  // Ecuadorian orange commercial plates
  root.addBox('Plate_Orange', 0.38, 0.12, 0.03, { pos: [0, 0.39, 2.15] });
  root.addBox('Plate_Orange', 0.38, 0.12, 0.03, { pos: [0, 0.46, -2.12] });
  // Twin chrome exhaust pipes
  root.addCyl('Chrome_Mirror', 0.038, 0.038, 0.22, 10, { pos: [-0.52, 0.27, -2.08], rot: [Math.PI / 2, 0, 0] });
  root.addCyl('Chrome_Mirror', 0.038, 0.038, 0.22, 10, { pos: [-0.42, 0.27, -2.08], rot: [Math.PI / 2, 0, 0] });

  // --- Headlights & Named Taillights ---
  const headNode = root.child('Headlights');
  for (const sx of [-0.62, 0.62]) {
    headNode.add('Emissive_Headlight', createBeveledBox(0.32, 0.14, 0.08, 0.03, 0.015), { pos: [sx, 0.61, 2.04] });
    root.addBox('Emissive_Amber', 0.08, 0.12, 0.08, { pos: [sx * 1.24, 0.61, 1.98] });
  }
  const tailNode = root.child('Taillights');
  for (const sx of [-0.62, 0.62]) {
    tailNode.add('Emissive_Taillight', createBeveledBox(0.34, 0.14, 0.08, 0.03, 0.015), { pos: [sx, 0.72, -2.04] });
  }

  // --- 4 Detailed 5-Spoke Wheels (y = radius = 0.34 so tire bottom touches y = 0!) ---
  buildDetailedWheel(root, 'Wheel_FL', [-0.86, 0.34,  1.28], { radius: 0.34, width: 0.24, spokes: 5 });
  buildDetailedWheel(root, 'Wheel_FR', [ 0.86, 0.34,  1.28], { radius: 0.34, width: 0.24, spokes: 5 });
  buildDetailedWheel(root, 'Wheel_RL', [-0.86, 0.34, -1.26], { radius: 0.34, width: 0.24, spokes: 5 });
  buildDetailedWheel(root, 'Wheel_RR', [ 0.86, 0.34, -1.26], { radius: 0.34, width: 0.24, spokes: 5 });

  return root;
}

// ============================================================================
// 4. VEHICLE 2: CAMIONETA 4x4 HD (Rugged Andean Double-Cab Pickup)
// ============================================================================

function buildCamioneta4x4HD() {
  const root = new PartCollector('Camioneta4x4_HD');

  // --- Sculpted Front Hood & Double-Cab Lower Body ---
  const frontCabStations = [
    { z: -0.45, pts: roundedRectProfile(0.88, 0.95, 0.90, 0.44, 0.76, 1.12, 0.08) },
    { z:  1.15, pts: roundedRectProfile(0.88, 0.95, 0.90, 0.44, 0.76, 1.12, 0.08) },
    { z:  1.95, pts: roundedRectProfile(0.84, 0.91, 0.84, 0.46, 0.74, 1.04, 0.08) },
    { z:  2.26, pts: roundedRectProfile(0.76, 0.83, 0.76, 0.50, 0.72, 0.96, 0.08) },
  ];
  root.add('Paint_PickupBlue', createLoft(frontCabStations));

  // Hood power scoop
  root.add('Paint_PickupBlue', createBeveledBox(0.56, 0.08, 0.75, 0.03, 0.02), { pos: [0, 1.12, 1.62] });
  root.addBox('Trim_DarkPlastic', 0.46, 0.05, 0.06, { pos: [0, 1.12, 2.00] });

  // White Andean lower accent stripe along flanks
  for (const sx of [-1, 1]) {
    root.addBox('Paint_WhiteGloss', 0.03, 0.12, 3.85, { pos: [sx * 0.945, 0.68, -0.05] });
  }

  // --- Open Recessed Cargo Bed (sides + floor + tailgate) ---
  root.add('Trim_DarkPlastic', createBeveledBox(1.74, 0.14, 1.82, 0.03, 0.015), { pos: [0, 0.62, -1.36] });
  for (const sx of [-0.86, 0.86]) {
    root.add('Paint_PickupBlue', createBeveledBox(0.18, 0.64, 1.86, 0.04, 0.02), { pos: [sx, 0.84, -1.36] });
  }
  // Tailgate
  root.add('Paint_PickupBlue', createBeveledBox(1.84, 0.62, 0.14, 0.04, 0.02), { pos: [0, 0.84, -2.24] });
  root.addBox('Chrome_Mirror', 0.24, 0.05, 0.04, { pos: [0, 1.06, -2.32] });

  // --- Double-Cab Roof, Pillars & Tinted Glass ---
  const cabRoof = [
    { z: -0.44, pts: roundedRectProfile(0.76, 0.78, 0.72, 1.72, 1.75, 1.80, 0.03) },
    { z:  0.86, pts: roundedRectProfile(0.76, 0.78, 0.72, 1.72, 1.75, 1.80, 0.03) },
  ];
  root.add('Paint_PickupBlue', createLoft(cabRoof));

  for (const sx of [-1, 1]) {
    root.addStraightPipe('Paint_PickupBlue', [sx * 0.86, 1.10, 1.24], [sx * 0.75, 1.74, 0.82], 0.048, 8);
    root.addStraightPipe('Trim_DarkPlastic', [sx * 0.87, 1.10, 0.26], [sx * 0.76, 1.74, 0.22], 0.048, 8);
    root.addStraightPipe('Paint_PickupBlue', [sx * 0.86, 1.10, -0.42], [sx * 0.75, 1.74, -0.42], 0.055, 8);
  }

  const cabGlass = [
    { z: -0.42, pts: roundedRectProfile(0.84, 0.80, 0.74, 1.10, 1.42, 1.72, 0.04) },
    { z:  0.80, pts: roundedRectProfile(0.84, 0.80, 0.74, 1.10, 1.42, 1.72, 0.04) },
    { z:  1.22, pts: roundedRectProfile(0.84, 0.82, 0.78, 1.10, 1.12, 1.14, 0.04) },
  ];
  root.add('Glass_Tinted', createLoft(cabGlass, { capFront: false, capBack: true }));

  // Visible Cabin Interior
  root.add('Trim_DarkPlastic', createBeveledBox(1.52, 0.26, 0.38, 0.04, 0.02), { pos: [0, 1.16, 0.94] });
  root.add('Trim_DarkPlastic', new THREE.TorusGeometry(0.16, 0.024, 8, 16), { pos: [-0.38, 1.28, 0.74], rot: [0.35, 0, 0] });
  addBucketSeat(root, 'Interior_Leather', -0.38, 0.96, 0.36, 1.0);
  addBucketSeat(root, 'Interior_Leather',  0.38, 0.96, 0.36, 1.0);
  root.add('Interior_Leather', createBeveledBox(1.38, 0.14, 0.42, 0.04, 0.02), { pos: [0, 0.96, -0.18] });

  // --- Off-Road 4x4 Hardware ---
  // Tubular front bullbar + skid plate
  root.addTube('Chrome_Mirror', [
    [-0.78, 0.56, 2.34], [-0.74, 0.96, 2.38], [0.74, 0.96, 2.38], [0.78, 0.56, 2.34],
  ], 0.042, 18, 8);
  root.addStraightPipe('Chrome_Mirror', [-0.74, 0.74, 2.36], [0.74, 0.74, 2.36], 0.034, 8);
  root.addStraightPipe('Chrome_Mirror', [-0.40, 0.54, 2.34], [-0.40, 0.96, 2.38], 0.032, 8);
  root.addStraightPipe('Chrome_Mirror', [ 0.40, 0.54, 2.34], [ 0.40, 0.96, 2.38], 0.032, 8);
  root.add('Alloy_Rim', createBeveledBox(0.92, 0.18, 0.22, 0.02, 0.01), { pos: [0, 0.42, 2.26], rot: [0.45, 0, 0] });

  // Heavy front & rear bumpers + chrome grille
  root.add('Trim_DarkPlastic', createBeveledBox(1.94, 0.24, 0.24, 0.04, 0.02), { pos: [0, 0.52, 2.26] });
  root.add('Chrome_Mirror', createBeveledBox(1.92, 0.22, 0.20, 0.04, 0.02), { pos: [0, 0.52, -2.30] });
  root.addBox('Trim_DarkPlastic', 0.94, 0.24, 0.06, { pos: [0, 0.80, 2.26] });
  for (let i = 0; i < 3; i++) {
    root.addBox('Chrome_Mirror', 0.90, 0.032, 0.07, { pos: [0, 0.73 + i * 0.07, 2.28] });
  }
  root.addBox('Paint_WhiteGloss', 0.38, 0.13, 0.03, { pos: [0, 0.52, 2.39] });
  root.addBox('Paint_WhiteGloss', 0.38, 0.13, 0.03, { pos: [0, 0.52, -2.41] });

  // Roof Rack + 4 Off-Road LED Spotlights
  for (const sx of [-0.66, 0.66]) {
    root.addStraightPipe('Trim_DarkPlastic', [sx, 1.84, -0.36], [sx, 1.84, 0.78], 0.028, 8);
    root.addStraightPipe('Trim_DarkPlastic', [sx, 1.77, -0.28], [sx, 1.84, -0.28], 0.024, 6);
    root.addStraightPipe('Trim_DarkPlastic', [sx, 1.77,  0.68], [sx, 1.84,  0.68], 0.024, 6);
  }
  for (const sz of [-0.30, 0.22, 0.74]) {
    root.addStraightPipe('Trim_DarkPlastic', [-0.66, 1.84, sz], [0.66, 1.84, sz], 0.024, 8);
  }
  for (const lx of [-0.46, -0.16, 0.16, 0.46]) {
    root.addCyl('Trim_DarkPlastic', 0.085, 0.075, 0.10, 12, { pos: [lx, 1.94, 0.76], rot: [Math.PI / 2, 0, 0] });
    root.addCyl('Emissive_Headlight', 0.072, 0.072, 0.02, 12, { pos: [lx, 1.94, 0.81], rot: [Math.PI / 2, 0, 0] });
  }

  // Black Tubular Roll-Bar in Cargo Bed
  root.addTube('Trim_DarkPlastic', [
    [-0.80, 1.12, -0.58], [-0.74, 1.74, -0.58], [0.74, 1.74, -0.58], [0.80, 1.12, -0.58],
  ], 0.044, 18, 8);
  for (const sx of [-0.74, 0.74]) {
    root.addStraightPipe('Trim_DarkPlastic', [sx, 1.66, -0.58], [sx, 1.12, -1.32], 0.036, 8);
  }

  // Angled Spare Wheel mounted inside Cargo Bed
  const spare = buildDetailedWheel(root, 'SpareWheel', [0, 0.98, -1.32], {
    radius: 0.39, width: 0.24, spokes: 6, offroadLugs: true, brakeCaliper: false,
  });
  // Tilt spare wheel slightly inside bed (re-orient via geometry rotation)
  for (const [, geos] of spare.buckets) {
    geos.forEach((g) => transformGeo(g, { rot: [0, 0, Math.PI / 2 - 0.35] }));
  }

  // Side Steps, Fender Flares, Side Mirrors, Door Handles, Exhaust
  for (const sx of [-1, 1]) {
    root.add('Trim_DarkPlastic', createBeveledBox(0.18, 0.06, 1.75, 0.02, 0.01), { pos: [sx * 0.99, 0.39, 0.18] });
    addFenderFlare(root, 'Trim_DarkPlastic', sx * 0.95, 0.44,  1.42, 0.48, 0.055, 1.5);
    addFenderFlare(root, 'Trim_DarkPlastic', sx * 0.95, 0.44, -1.40, 0.48, 0.055, 1.5);
    root.addStraightPipe('Trim_DarkPlastic', [sx * 0.88, 1.14, 0.92], [sx * 1.06, 1.18, 0.88], 0.024, 6);
    root.add('Chrome_Mirror', createBeveledBox(0.18, 0.14, 0.10, 0.03, 0.015), { pos: [sx * 1.10, 1.20, 0.86] });
    root.addBox('Chrome_Mirror', 0.04, 0.04, 0.14, { pos: [sx * 0.95, 1.02, 0.42] });
    root.addBox('Chrome_Mirror', 0.04, 0.04, 0.14, { pos: [sx * 0.95, 1.02, -0.18] });
  }
  root.addCyl('Chrome_Mirror', 0.045, 0.045, 0.28, 10, { pos: [0.64, 0.38, -2.28], rot: [Math.PI / 2, 0, 0] });

  // Headlights & Taillights
  const headNode = root.child('Headlights');
  for (const sx of [-0.66, 0.66]) {
    headNode.add('Emissive_Headlight', createBeveledBox(0.32, 0.16, 0.08, 0.03, 0.015), { pos: [sx, 0.82, 2.25] });
    root.addBox('Emissive_Amber', 0.16, 0.08, 0.07, { pos: [sx, 0.54, 2.34] });
  }
  const tailNode = root.child('Taillights');
  for (const sx of [-0.82, 0.82]) {
    tailNode.add('Emissive_Taillight', createBeveledBox(0.14, 0.34, 0.08, 0.03, 0.015), { pos: [sx, 0.90, -2.28] });
  }

  // --- 4 Chunky Off-Road Wheels (y = radius = 0.43) ---
  buildDetailedWheel(root, 'Wheel_FL', [-0.92, 0.43,  1.42], { radius: 0.43, width: 0.30, spokes: 6, offroadLugs: true });
  buildDetailedWheel(root, 'Wheel_FR', [ 0.92, 0.43,  1.42], { radius: 0.43, width: 0.30, spokes: 6, offroadLugs: true });
  buildDetailedWheel(root, 'Wheel_RL', [-0.92, 0.43, -1.40], { radius: 0.43, width: 0.30, spokes: 6, offroadLugs: true });
  buildDetailedWheel(root, 'Wheel_RR', [ 0.92, 0.43, -1.40], { radius: 0.43, width: 0.30, spokes: 6, offroadLugs: true });

  return root;
}

// ============================================================================
// 5. VEHICLE 3: CHIVA RUMBERA HD (Festive Ecuadorian Open-Air Party Bus)
// ============================================================================

function buildChivaRumberaHD() {
  const root = new PartCollector('ChivaRumbera_HD');

  // --- Chassis floor deck ---
  root.add('Wood_DarkOak', createBeveledBox(2.22, 0.16, 5.55, 0.03, 0.015), { pos: [0, 0.72, -0.45] });
  root.add('Trim_DarkPlastic', createBeveledBox(1.85, 0.22, 6.20, 0.03, 0.015), { pos: [0, 0.56, 0.0] });

  // --- Sculpted Rounded Vintage Bus Nose (Yellow) ---
  const noseStations = [
    { z: 2.00, pts: roundedRectProfile(1.06, 1.12, 1.06, 0.58, 1.08, 1.56, 0.10) },
    { z: 2.65, pts: roundedRectProfile(0.98, 1.06, 0.96, 0.58, 1.02, 1.48, 0.12) },
    { z: 3.15, pts: roundedRectProfile(0.86, 0.94, 0.82, 0.60, 0.96, 1.34, 0.14) },
    { z: 3.38, pts: roundedRectProfile(0.68, 0.76, 0.64, 0.64, 0.92, 1.20, 0.14) },
  ];
  root.add('Paint_EcuadorYellow', createLoft(noseStations));

  // Vintage Chrome Grille & Curved Front Bumper
  root.add('Chrome_Mirror', createBeveledBox(1.04, 0.52, 0.08, 0.08, 0.02), { pos: [0, 0.96, 3.36] });
  root.addBox('Trim_DarkPlastic', 0.92, 0.42, 0.07, { pos: [0, 0.96, 3.38] });
  for (let i = -3; i <= 3; i++) {
    root.addBox('Chrome_Mirror', 0.03, 0.40, 0.08, { pos: [i * 0.12, 0.96, 3.40] });
  }
  root.add('Chrome_Mirror', createBeveledBox(2.26, 0.22, 0.22, 0.06, 0.02), { pos: [0, 0.56, 3.38] });
  root.add('Chrome_Mirror', createBeveledBox(2.26, 0.22, 0.20, 0.06, 0.02), { pos: [0, 0.56, -3.28] });

  // Classic Round Vintage Headlamps in Chrome Bezels
  const headNode = root.child('Headlights');
  for (const sx of [-0.76, 0.76]) {
    root.addCyl('Chrome_Mirror', 0.17, 0.17, 0.14, 16, { pos: [sx, 0.98, 3.24], rot: [Math.PI / 2, 0, 0] });
    headNode.addCyl('Emissive_Headlight', 0.14, 0.14, 0.04, 16, { pos: [sx, 0.98, 3.31], rot: [Math.PI / 2, 0, 0] });
    addFenderFlare(root, 'Paint_EcuadorRed', sx * 1.42, 0.48,  2.05, 0.54, 0.065, 1.4);
    addFenderFlare(root, 'Paint_EcuadorRed', sx * 1.42, 0.48, -1.95, 0.54, 0.065, 1.4);
  }

  // --- Lower Tricolor Livery Side Panels (Yellow / Blue / Red) ---
  for (const sx of [-1.10, 1.10]) {
    root.add('Paint_EcuadorYellow', createBeveledBox(0.10, 0.28, 5.28, 0.02, 0.01), { pos: [sx, 1.26, -0.58] });
    root.add('Paint_EcuadorBlue',   createBeveledBox(0.10, 0.24, 5.28, 0.02, 0.01), { pos: [sx, 1.00, -0.58] });
    root.add('Paint_EcuadorRed',    createBeveledBox(0.10, 0.24, 5.28, 0.02, 0.01), { pos: [sx, 0.76, -0.58] });
  }
  // Rear tricolor transom panel
  root.add('Paint_EcuadorYellow', createBeveledBox(2.22, 0.30, 0.12, 0.02, 0.01), { pos: [0, 1.26, -3.22] });
  root.add('Paint_EcuadorBlue',   createBeveledBox(2.22, 0.24, 0.12, 0.02, 0.01), { pos: [0, 1.00, -3.22] });
  root.add('Paint_EcuadorRed',    createBeveledBox(2.22, 0.24, 0.12, 0.02, 0.01), { pos: [0, 0.76, -3.22] });

  // --- Front Windshield & Driver Cab ---
  root.add('Glass_Tinted', createBeveledBox(2.04, 0.88, 0.06, 0.04, 0.015), { pos: [0, 2.02, 2.04], rot: [-0.14, 0, 0] });
  root.addStraightPipe('Chrome_Mirror', [0, 1.56, 2.08], [0, 2.48, 1.98], 0.032, 8);
  // Driver seat + big bus steering wheel
  addBucketSeat(root, 'Interior_Leather', -0.58, 0.96, 1.48, 1.05);
  root.add('Trim_DarkPlastic', new THREE.TorusGeometry(0.22, 0.028, 8, 16), { pos: [-0.58, 1.46, 1.78], rot: [0.55, 0, 0] });

  // --- Open-Air Wooden Side Railings, Pillars & 4 Passenger Bench Rows ---
  const postZs = [2.00, 1.05, 0.05, -0.95, -1.95, -3.16];
  for (const sx of [-1.08, 1.08]) {
    for (const pz of postZs) {
      root.addCyl('Wood_DarkOak', 0.045, 0.05, 1.22, 8, { pos: [sx, 1.96, pz] });
    }
    // Horizontal wooden safety railings along open sides
    root.add('Wood_Pine', createBeveledBox(0.07, 0.07, 5.20, 0.02, 0.01), { pos: [sx, 1.62, -0.58] });
    root.add('Wood_Pine', createBeveledBox(0.06, 0.06, 5.20, 0.02, 0.01), { pos: [sx, 1.45, -0.58] });
  }
  // 4 Wooden Bench Rows inside the open-air party bus
  for (const bz of [0.65, -0.35, -1.35, -2.35]) {
    root.add('Wood_Pine', createBeveledBox(1.88, 0.09, 0.44, 0.02, 0.01), { pos: [0, 1.12, bz] });
    root.add('Wood_Pine', createBeveledBox(1.88, 0.42, 0.08, 0.02, 0.01), { pos: [0, 1.38, bz - 0.22], rot: [-0.14, 0, 0] });
    for (const bx of [-0.72, 0.72]) {
      root.addBox('Wood_DarkOak', 0.08, 0.34, 0.34, { pos: [bx, 0.94, bz] });
    }
  }

  // --- Arched Chiva Roof + Festive Party Bulbs ---
  const roofStations = [
    { z: -3.26, pts: roundedRectProfile(1.14, 1.16, 1.04, 2.52, 2.62, 2.74, 0.06) },
    { z:  2.05, pts: roundedRectProfile(1.14, 1.16, 1.04, 2.52, 2.62, 2.74, 0.06) },
    { z:  2.38, pts: roundedRectProfile(1.08, 1.08, 0.94, 2.46, 2.52, 2.60, 0.05) },
  ];
  root.add('Paint_WhiteGloss', createLoft(roofStations));
  // Tricolor roof fascia band
  for (const sx of [-1.14, 1.14]) {
    root.addBox('Paint_EcuadorYellow', 0.04, 0.09, 5.36, { pos: [sx, 2.56, -0.58] });
  }

  // Overhead Festive Party Bulbs along both sides & front brow
  const bulbMats = ['Emissive_BulbWarm', 'Emissive_BulbCyan', 'Emissive_BulbMagenta'];
  for (let i = 0; i < 11; i++) {
    const bz = -2.95 + i * 0.50;
    const mat = bulbMats[i % 3];
    root.addSphere(mat, 0.062, 8, 6, { pos: [-1.16, 2.48, bz] });
    root.addSphere(mat, 0.062, 8, 6, { pos: [ 1.16, 2.48, bz] });
  }
  for (let i = 0; i < 7; i++) {
    const bx = -0.90 + i * 0.30;
    root.addSphere(bulbMats[i % 3], 0.062, 8, 6, { pos: [bx, 2.48, 2.34] });
  }

  // --- Rooftop Luggage Rack + Party Loudspeakers + Crates ---
  for (const sx of [-0.94, 0.94]) {
    root.addStraightPipe('Chrome_Mirror', [sx, 2.94, -2.95], [sx, 2.94, 1.65], 0.028, 8);
    for (const pz of [-2.85, -1.35, 0.15, 1.55]) {
      root.addStraightPipe('Chrome_Mirror', [sx, 2.72, pz], [sx, 2.94, pz], 0.024, 6);
    }
  }
  root.addStraightPipe('Chrome_Mirror', [-0.94, 2.94, -2.95], [0.94, 2.94, -2.95], 0.028, 8);
  root.addStraightPipe('Chrome_Mirror', [-0.94, 2.94,  1.65], [0.94, 2.94,  1.65], 0.028, 8);

  // Dual Rooftop Party Loudspeakers
  for (const sx of [-0.52, 0.52]) {
    root.add('Trim_DarkPlastic', createBeveledBox(0.56, 0.42, 0.44, 0.03, 0.015), { pos: [sx, 2.96, 1.12] });
    root.addCyl('Alloy_Rim', 0.15, 0.15, 0.04, 14, { pos: [sx, 2.96, 1.35], rot: [Math.PI / 2, 0, 0] });
    root.addCyl('Trim_DarkPlastic', 0.08, 0.08, 0.05, 12, { pos: [sx, 2.96, 1.36], rot: [Math.PI / 2, 0, 0] });
  }
  // Festive rooftop luggage crates
  root.add('Wood_Pine', createBeveledBox(0.75, 0.34, 0.62, 0.03, 0.015), { pos: [-0.36, 2.90, -1.65] });
  root.add('Paint_EcuadorBlue', createBeveledBox(0.68, 0.30, 0.58, 0.03, 0.015), { pos: [0.42, 2.88, -1.85] });
  root.add('Paint_EcuadorRed', createBeveledBox(0.84, 0.28, 0.55, 0.03, 0.015), { pos: [0.0, 2.87, -0.55] });

  // --- Rear Tubular Climbing Ladder + Taillights + Exhaust ---
  for (const lx of [0.56, 0.92]) {
    root.addStraightPipe('Chrome_Mirror', [lx, 0.66, -3.32], [lx, 2.92, -3.32], 0.026, 8);
  }
  for (let r = 0; r < 7; r++) {
    const ry = 0.85 + r * 0.32;
    root.addStraightPipe('Chrome_Mirror', [0.56, ry, -3.32], [0.92, ry, -3.32], 0.020, 6);
  }
  const tailNode = root.child('Taillights');
  for (const sx of [-0.82, 0.82]) {
    tailNode.addCyl('Emissive_Taillight', 0.11, 0.11, 0.06, 12, { pos: [sx, 0.88, -3.28], rot: [Math.PI / 2, 0, 0] });
  }
  root.addCyl('Chrome_Mirror', 0.05, 0.05, 0.32, 10, { pos: [-0.72, 0.42, -3.28], rot: [Math.PI / 2, 0, 0] });

  // --- Heavy-Duty Wheels (Single Front, Dual Rear Tires!) ---
  buildDetailedWheel(root, 'Wheel_FL', [-1.04, 0.48,  2.05], { radius: 0.48, width: 0.30, spokes: 6 });
  buildDetailedWheel(root, 'Wheel_FR', [ 1.04, 0.48,  2.05], { radius: 0.48, width: 0.30, spokes: 6 });
  buildDetailedWheel(root, 'Wheel_RL', [-0.92, 0.48, -1.95], { radius: 0.48, width: 0.26, spokes: 6, dual: true });
  buildDetailedWheel(root, 'Wheel_RR', [ 0.92, 0.48, -1.95], { radius: 0.48, width: 0.26, spokes: 6, dual: true });

  return root;
}

// ============================================================================
// 6. VEHICLE 4: HELICOPTERO TRICOLOR HD (Aerodynamic Ecuadorian Helicopter)
// ============================================================================

function buildHelicopteroTricolorHD() {
  const root = new PartCollector('HelicopteroTricolor_HD');

  // --- Sleek Aerodynamic Teardrop Fuselage (White upper + Navy belly) ---
  const fuselageStations = [
    { z: -1.65, pts: ellipseProfile(0.38, 0.42, 1.56, 16, 0.05) },
    { z: -1.05, pts: ellipseProfile(0.74, 0.68, 1.48, 16, 0.12) },
    { z: -0.25, pts: ellipseProfile(0.95, 0.78, 1.42, 16, 0.18) },
    { z:  0.65, pts: ellipseProfile(0.96, 0.78, 1.40, 16, 0.18) },
    { z:  1.45, pts: ellipseProfile(0.84, 0.66, 1.32, 16, 0.18) },
    { z:  2.20, pts: ellipseProfile(0.56, 0.44, 1.18, 16, 0.14) },
    { z:  2.68, pts: ellipseProfile(0.24, 0.22, 1.08, 16, 0.05) },
  ];
  root.add('Paint_WhiteGloss', createLoft(fuselageStations));

  // Navy aerodynamic lower belly pan
  const bellyStations = [
    { z: -1.25, pts: ellipseProfile(0.62, 0.26, 0.94, 12) },
    { z:  0.40, pts: ellipseProfile(0.88, 0.30, 0.86, 12) },
    { z:  1.85, pts: ellipseProfile(0.66, 0.24, 0.92, 12) },
    { z:  2.52, pts: ellipseProfile(0.28, 0.14, 0.98, 12) },
  ];
  root.add('Paint_Navy', createLoft(bellyStations));

  // Curved Transparent Bubble Cockpit Canopy (shows pilots & console!)
  const canopyStations = [
    { z: 0.75, pts: ellipseProfile(0.92, 0.56, 1.52, 16) },
    { z: 1.55, pts: ellipseProfile(0.82, 0.50, 1.44, 16) },
    { z: 2.22, pts: ellipseProfile(0.54, 0.34, 1.28, 16) },
    { z: 2.58, pts: ellipseProfile(0.22, 0.16, 1.14, 16) },
  ];
  root.add('Glass_Cockpit', createLoft(canopyStations, { capFront: true, capBack: false }));

  // Cockpit interior: pilot seats + avionics console + cyclic sticks
  addBucketSeat(root, 'Interior_Fabric', -0.34, 1.04, 1.02, 0.86);
  addBucketSeat(root, 'Interior_Fabric',  0.34, 1.04, 1.02, 0.86);
  root.add('Trim_DarkPlastic', createBeveledBox(1.10, 0.28, 0.42, 0.04, 0.02), { pos: [0, 1.18, 1.66] });
  root.addBox('Emissive_BulbCyan', 0.42, 0.10, 0.04, { pos: [0, 1.26, 1.45] });
  root.addStraightPipe('Trim_DarkPlastic', [-0.34, 0.98, 1.38], [-0.34, 1.28, 1.28], 0.02, 6);
  root.addStraightPipe('Trim_DarkPlastic', [ 0.34, 0.98, 1.38], [ 0.34, 1.28, 1.28], 0.02, 6);

  // Twin-turbine engine cowling & intakes on top
  const cowlStations = [
    { z: -1.15, pts: ellipseProfile(0.42, 0.26, 2.08, 12) },
    { z: -0.20, pts: ellipseProfile(0.56, 0.32, 2.12, 12) },
    { z:  0.65, pts: ellipseProfile(0.50, 0.28, 2.08, 12) },
    { z:  1.05, pts: ellipseProfile(0.32, 0.18, 1.98, 12) },
  ];
  root.add('Paint_Navy', createLoft(cowlStations));
  for (const sx of [-0.28, 0.28]) {
    root.addCyl('Chrome_Mirror', 0.11, 0.13, 0.36, 12, { pos: [sx, 2.06, -1.22], rot: [Math.PI / 2, 0, 0] });
  }

  // --- Ecuadorian Tricolor Side Livery Stripes ---
  for (const sx of [-1, 1]) {
    root.addBox('Paint_EcuadorYellow', 0.04, 0.12, 2.05, { pos: [sx * 0.95, 1.34, 0.05] });
    root.addBox('Paint_EcuadorBlue',   0.04, 0.09, 2.05, { pos: [sx * 0.95, 1.23, 0.05] });
    root.addBox('Paint_EcuadorRed',    0.04, 0.08, 2.05, { pos: [sx * 0.95, 1.14, 0.05] });
  }

  // --- Tapered Tail Boom with Tricolor Bands & Empennage ---
  const tailStations = [
    { z: -5.35, pts: ellipseProfile(0.11, 0.15, 1.68, 12) },
    { z: -3.60, pts: ellipseProfile(0.20, 0.24, 1.62, 12) },
    { z: -1.55, pts: ellipseProfile(0.36, 0.40, 1.56, 12) },
  ];
  root.add('Paint_WhiteGloss', createLoft(tailStations));
  // Tricolor bands wrapping the tail boom
  root.addCyl('Paint_EcuadorYellow', 0.22, 0.24, 0.36, 12, { pos: [0, 1.62, -3.20], rot: [Math.PI / 2, 0, 0] });
  root.addCyl('Paint_EcuadorBlue',   0.20, 0.22, 0.32, 12, { pos: [0, 1.63, -3.54], rot: [Math.PI / 2, 0, 0] });
  root.addCyl('Paint_EcuadorRed',    0.18, 0.20, 0.32, 12, { pos: [0, 1.64, -3.86], rot: [Math.PI / 2, 0, 0] });

  // Swept Vertical Tail Fin + Horizontal Stabilizers
  root.add('Paint_Navy', createBeveledBox(0.10, 1.28, 0.62, 0.04, 0.02), { pos: [0, 2.08, -5.22], rot: [-0.26, 0, 0] });
  root.add('Paint_EcuadorYellow', createBeveledBox(0.11, 0.26, 0.56, 0.02, 0.01), { pos: [0, 2.48, -5.32], rot: [-0.26, 0, 0] });
  root.add('Paint_Navy', createBeveledBox(1.85, 0.07, 0.38, 0.03, 0.015), { pos: [0, 1.66, -4.35] });
  for (const sx of [-0.92, 0.92]) {
    root.add('Paint_EcuadorRed', createBeveledBox(0.06, 0.36, 0.34, 0.02, 0.01), { pos: [sx, 1.68, -4.35] });
  }

  // 4-Blade Tail Rotor (on left side of vertical fin)
  root.addCyl('Chrome_Mirror', 0.08, 0.08, 0.16, 10, { pos: [-0.14, 2.16, -5.28], rot: [0, 0, Math.PI / 2] });
  root.addBox('Rotor_Carbon', 0.03, 1.15, 0.09, { pos: [-0.21, 2.16, -5.28] });
  root.addBox('Rotor_Carbon', 0.03, 0.09, 1.15, { pos: [-0.21, 2.16, -5.28] });

  // --- Tubular Landing Skids with Cross-Struts (bottom at y = 0.0!) ---
  for (const sx of [-1.02, 1.02]) {
    root.addTube('Trim_DarkPlastic', [
      [sx, 0.06, -1.45],
      [sx, 0.06,  0.40],
      [sx, 0.06,  1.85],
      [sx, 0.26,  2.35],
    ], 0.058, 18, 10);
    // Angled cross-struts connecting skid to fuselage
    root.addStraightPipe('Chrome_Mirror', [sx, 0.08,  1.22], [sx * 0.62, 0.84,  1.12], 0.038, 8);
    root.addStraightPipe('Chrome_Mirror', [sx, 0.08, -0.78], [sx * 0.62, 0.84, -0.68], 0.038, 8);
  }

  // --- 4-Blade Main Rotor Assembly (`HELI_ROTOR` for runtime Y-axis spin!) ---
  const rotor = root.child('HELI_ROTOR', [0, 2.52, 0.32]);
  rotor.addCyl('Chrome_Mirror', 0.10, 0.12, 0.42, 12, { pos: [0, -0.14, 0] });
  rotor.addCyl('Trim_DarkPlastic', 0.24, 0.26, 0.14, 14, { pos: [0, 0.06, 0] });
  rotor.addSphere('Chrome_Mirror', 0.16, 12, 8, { pos: [0, 0.14, 0], scale: [1, 0.55, 1] });
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const bx = Math.sin(angle) * 1.90;
    const bz = Math.cos(angle) * 1.90;
    rotor.add('Rotor_Carbon', createBeveledBox(0.24, 0.036, 3.55, 0.02, 0.008), {
      pos: [bx, 0.08, bz],
      rot: [0, angle, 0],
    });
    // Yellow safety tip on each blade
    const tx = Math.sin(angle) * 3.58;
    const tz = Math.cos(angle) * 3.58;
    rotor.add('Paint_EcuadorYellow', createBeveledBox(0.24, 0.038, 0.28, 0.02, 0.008), {
      pos: [tx, 0.08, tz],
      rot: [0, angle, 0],
    });
  }

  // --- Nose Searchlight & Red/Green Nav Beacons ---
  const headNode = root.child('Headlights');
  root.addSphere('Trim_DarkPlastic', 0.14, 10, 8, { pos: [0, 0.82, 2.30] });
  headNode.addCyl('Emissive_Headlight', 0.11, 0.11, 0.06, 12, { pos: [0, 0.80, 2.42], rot: [Math.PI / 2, 0, 0] });

  const tailNode = root.child('Taillights');
  tailNode.addSphere('Emissive_Taillight', 0.075, 8, 6, { pos: [-0.95, 1.32, 0.85] }); // Port red nav light
  tailNode.addSphere('Emissive_Taillight', 0.075, 8, 6, { pos: [ 0.00, 2.74, -5.38] }); // Tail anti-collision beacon
  root.addSphere('Emissive_NavGreen', 0.075, 8, 6, { pos: [ 0.95, 1.32, 0.85] });     // Starboard green nav light

  return root;
}

// ============================================================================
// 7. VEHICLE 5: COCHE MADERA HD (Fiestas de Quito Wooden Soapbox Racer)
// ============================================================================

function buildCocheMaderaHD() {
  const root = new PartCollector('CocheMadera_HD');

  // --- Planked Pine-Wood Frame & Slatted Floorboard ---
  for (const sx of [-0.36, 0.36]) {
    root.add('Wood_Pine', createBeveledBox(0.11, 0.10, 1.92, 0.02, 0.01), { pos: [sx, 0.26, 0.02] });
  }
  // 5 Wooden crossbeams
  for (const cz of [-0.78, -0.36, 0.08, 0.50, 0.88]) {
    root.add('Wood_DarkOak', createBeveledBox(0.84, 0.07, 0.10, 0.015, 0.008), { pos: [0, 0.22, cz] });
  }
  // Slatted wooden floor planks
  for (let i = -2; i <= 2; i++) {
    root.add('Wood_Pine', createBeveledBox(0.11, 0.04, 1.72, 0.01, 0.006), { pos: [i * 0.13, 0.30, -0.02] });
  }

  // Sculpted wooden side fairing panels with racing stripes
  for (const sx of [-0.41, 0.41]) {
    root.add('Wood_Pine', createBeveledBox(0.06, 0.28, 1.48, 0.02, 0.01), { pos: [sx, 0.42, -0.06] });
    root.addBox('Paint_EcuadorRed', 0.07, 0.06, 1.38, { pos: [sx, 0.46, -0.06] });
    root.addBox('Paint_EcuadorYellow', 0.07, 0.05, 1.38, { pos: [sx, 0.39, -0.06] });
  }

  // Tapered wooden nose cowling + angled front bumper
  const noseStations = [
    { z: 0.42, pts: roundedRectProfile(0.40, 0.42, 0.36, 0.26, 0.44, 0.58, 0.04) },
    { z: 0.92, pts: roundedRectProfile(0.32, 0.34, 0.28, 0.26, 0.38, 0.46, 0.04) },
    { z: 1.08, pts: roundedRectProfile(0.24, 0.25, 0.20, 0.26, 0.34, 0.38, 0.03) },
  ];
  root.add('Wood_Pine', createLoft(noseStations));
  // Angled wooden front bumper + steel corner bolts
  root.add('Wood_DarkOak', createBeveledBox(0.96, 0.11, 0.10, 0.02, 0.01), { pos: [0, 0.27, 1.06] });
  for (const sx of [-0.34, 0.34]) {
    root.addCyl('Alloy_Rim', 0.025, 0.025, 0.13, 8, { pos: [sx, 0.27, 1.06] });
  }

  // --- Pivoted Front Steering Axle, Handlebar & Hemp Steering Ropes ---
  root.add('Wood_DarkOak', createBeveledBox(0.96, 0.08, 0.09, 0.015, 0.008), { pos: [0, 0.22, 0.74] });
  root.add('Wood_DarkOak', createBeveledBox(0.96, 0.08, 0.09, 0.015, 0.008), { pos: [0, 0.22, -0.70] });
  // Central kingpin bolt
  root.addCyl('Chrome_Mirror', 0.035, 0.035, 0.16, 10, { pos: [0, 0.26, 0.74] });
  // Steering column + wooden handlebar
  root.addStraightPipe('Wood_DarkOak', [0, 0.32, 0.56], [0, 0.68, 0.36], 0.028, 8);
  root.add('Wood_Pine', createBeveledBox(0.58, 0.055, 0.055, 0.015, 0.008), { pos: [0, 0.68, 0.36] });
  // Rubber handlebar grips
  for (const sx of [-0.26, 0.26]) {
    root.addCyl('Rubber_Tire', 0.032, 0.032, 0.12, 10, { pos: [sx, 0.68, 0.36], rot: [0, 0, Math.PI / 2] });
  }
  // Braided Hemp Steering Ropes from handlebar to front axle ends
  root.addStraightPipe('Rope_Hemp', [-0.22, 0.66, 0.36], [-0.38, 0.25, 0.74], 0.014, 6);
  root.addStraightPipe('Rope_Hemp', [ 0.22, 0.66, 0.36], [ 0.38, 0.25, 0.74], 0.014, 6);

  // Side wooden handbrake lever
  root.addStraightPipe('Wood_DarkOak', [0.43, 0.30, -0.18], [0.46, 0.64, -0.05], 0.022, 6);
  root.addCyl('Rubber_Tire', 0.028, 0.028, 0.10, 8, { pos: [0.46, 0.64, -0.05] });

  // --- Upholstered Racing Seat ---
  addBucketSeat(root, 'Interior_Leather', 0, 0.37, -0.22, 1.05);

  // --- Wooden Roll-Bar + Fluttering Ecuadorian Tricolor Flag ---
  root.addTube('Wood_DarkOak', [
    [-0.36, 0.42, -0.58], [-0.32, 0.98, -0.58], [0.32, 0.98, -0.58], [0.36, 0.42, -0.58],
  ], 0.034, 16, 8);
  for (const sx of [-0.30, 0.30]) {
    root.addStraightPipe('Wood_DarkOak', [sx, 0.94, -0.58], [sx, 0.36, -0.92], 0.028, 6);
  }
  // Flagpole + Ecuadorian tricolor flag
  root.addStraightPipe('Chrome_Mirror', [0.32, 0.96, -0.58], [0.32, 1.46, -0.58], 0.014, 6);
  root.addBox('Paint_EcuadorYellow', 0.02, 0.14, 0.34, { pos: [0.32, 1.38, -0.75] });
  root.addBox('Paint_EcuadorBlue',   0.02, 0.08, 0.34, { pos: [0.32, 1.27, -0.75] });
  root.addBox('Paint_EcuadorRed',    0.02, 0.08, 0.34, { pos: [0.32, 1.19, -0.75] });

  // Front race lamp & rear safety reflector
  const headNode = root.child('Headlights');
  headNode.addCyl('Emissive_Headlight', 0.065, 0.065, 0.05, 12, { pos: [0, 0.42, 1.09], rot: [Math.PI / 2, 0, 0] });
  const tailNode = root.child('Taillights');
  tailNode.addBox('Emissive_Taillight', 0.16, 0.06, 0.04, { pos: [0, 0.34, -0.94] });

  // --- 4 Detailed Wooden/Bearing Soapbox Wheels (y = radius = 0.22) ---
  buildDetailedWheel(root, 'Wheel_FL', [-0.50, 0.22,  0.74], { radius: 0.22, width: 0.13, wooden: true });
  buildDetailedWheel(root, 'Wheel_FR', [ 0.50, 0.22,  0.74], { radius: 0.22, width: 0.13, wooden: true });
  buildDetailedWheel(root, 'Wheel_RL', [-0.50, 0.22, -0.70], { radius: 0.22, width: 0.14, wooden: true });
  buildDetailedWheel(root, 'Wheel_RR', [ 0.50, 0.22, -0.70], { radius: 0.22, width: 0.14, wooden: true });

  return root;
}

// ============================================================================
// 8. VEHICLE 6: MOTO ECUATORIANA HD (Street/Touring Motorcycle)
// ============================================================================

/**
 * Helper for spoked two-wheeler wheels (motorcycle or bicycle) centered at axle origin.
 * Axle is along X so .rotation.x spins forward along +Z.
 */
function buildSpokedTwoWheelerWheel(parent, name, pos, {
  radius = 0.33,
  tireWidth = 0.13,
  rimRatio = 0.72,
  spokeCount = 12,
  spokeRadius = 0.0045,
  hubWidth = 0.12,
  discRadius = 0.145,
  discSide = -1,
  caliper = true,
  latheSegs = 18,
} = {}) {
  const wheel = parent.child(name, pos);
  const hw = tireWidth / 2;
  const rRim = radius * rimRatio;
  const rMid = (radius + rRim) * 0.5;

  // Rounded street/MTB tire cross-section via LatheGeometry
  const tirePts = [
    new THREE.Vector2(rRim, -hw * 0.72),
    new THREE.Vector2(rMid, -hw),
    new THREE.Vector2(radius * 0.96, -hw * 0.78),
    new THREE.Vector2(radius, -hw * 0.28),
    new THREE.Vector2(radius,  hw * 0.28),
    new THREE.Vector2(radius * 0.96,  hw * 0.78),
    new THREE.Vector2(rMid,  hw),
    new THREE.Vector2(rRim,  hw * 0.72),
    new THREE.Vector2(rRim, -hw * 0.72),
  ];
  wheel.add('Rubber_Tire', new THREE.LatheGeometry(tirePts, latheSegs), { rot: [0, 0, Math.PI / 2] });

  // Alloy rim hoop
  const rimPts = [
    new THREE.Vector2(rRim * 0.90, -hw * 0.55),
    new THREE.Vector2(rRim * 1.01, -hw * 0.68),
    new THREE.Vector2(rRim * 1.01,  hw * 0.68),
    new THREE.Vector2(rRim * 0.90,  hw * 0.55),
    new THREE.Vector2(rRim * 0.90, -hw * 0.55),
  ];
  wheel.add('Alloy_Rim', new THREE.LatheGeometry(rimPts, latheSegs), { rot: [0, 0, Math.PI / 2] });

  // Central hub & axle nut
  wheel.addCyl('Engine_DarkMetal', rRim * 0.19, rRim * 0.19, hubWidth, 10, { rot: [0, 0, Math.PI / 2] });
  wheel.addCyl('Chrome_Mirror', rRim * 0.08, rRim * 0.08, hubWidth * 1.24, 8, { rot: [0, 0, Math.PI / 2] });

  // Crossed laced spokes (alternating flange sides)
  const flangeX = hubWidth * 0.36;
  for (let i = 0; i < spokeCount; i++) {
    const aRim = (i / spokeCount) * Math.PI * 2;
    const aHub = aRim + (i % 2 === 0 ? 0.38 : -0.38);
    const side = i % 2 === 0 ? flangeX : -flangeX;
    const pHub = [side, Math.sin(aHub) * rRim * 0.17, Math.cos(aHub) * rRim * 0.17];
    const pRim = [0, Math.sin(aRim) * rRim * 0.91, Math.cos(aRim) * rRim * 0.91];
    wheel.addStraightPipe('Chrome_Mirror', pHub, pRim, spokeRadius, 5);
  }

  // Ventilated brake rotor disc
  const discX = discSide * (hubWidth * 0.44);
  wheel.addCyl('Brake_Disc', discRadius, discRadius, 0.012, 16, {
    pos: [discX, 0, 0],
    rot: [0, 0, Math.PI / 2],
  });
  wheel.addCyl('Engine_DarkMetal', discRadius * 0.56, discRadius * 0.56, 0.016, 12, {
    pos: [discX, 0, 0],
    rot: [0, 0, Math.PI / 2],
  });
  if (caliper) {
    wheel.addBox('Brake_Caliper', 0.042, discRadius * 0.44, discRadius * 0.32, {
      pos: [discX, discRadius * 0.48, -discRadius * 0.58],
    });
  }

  return wheel;
}

function buildMotoEcuatorianaHD() {
  const root = new PartCollector('MotoEcuatoriana_HD');

  // --- Tubular Steel Trellis Frame ---
  const headTop = [0, 0.92, 0.50];
  const headBot = [0, 0.76, 0.54];
  root.addStraightPipe('Engine_DarkMetal', headBot, headTop, 0.032, 10);

  for (const sx of [-1, 1]) {
    // Upper & lower trellis main rails
    const midTop = [sx * 0.13, 0.78,  0.14];
    const midBot = [sx * 0.14, 0.60,  0.18];
    const pivot  = [sx * 0.13, 0.43, -0.18];
    const seatJ  = [sx * 0.12, 0.74, -0.20];
    const tailPt = [sx * 0.09, 0.84, -0.76];
    const cradle = [sx * 0.13, 0.36,  0.22];

    root.addStraightPipe('Paint_MotoRed', [sx * 0.03, 0.89, 0.49], midTop, 0.016, 6);
    root.addStraightPipe('Paint_MotoRed', midTop, seatJ, 0.016, 6);
    root.addStraightPipe('Paint_MotoRed', [sx * 0.03, 0.78, 0.52], midBot, 0.016, 6);
    root.addStraightPipe('Paint_MotoRed', midBot, pivot, 0.016, 6);
    // Trellis diagonal triangulation struts
    root.addStraightPipe('Paint_MotoRed', midTop, midBot, 0.013, 5);
    root.addStraightPipe('Paint_MotoRed', midTop, pivot, 0.013, 5);
    root.addStraightPipe('Paint_MotoRed', midBot, seatJ, 0.013, 5);
    root.addStraightPipe('Paint_MotoRed', seatJ, pivot, 0.015, 6);
    // Lower engine cradle & rear subframe
    root.addStraightPipe('Engine_DarkMetal', [sx * 0.03, 0.76, 0.53], cradle, 0.015, 6);
    root.addStraightPipe('Engine_DarkMetal', cradle, pivot, 0.015, 6);
    root.addStraightPipe('Engine_DarkMetal', seatJ, tailPt, 0.014, 6);
    root.addStraightPipe('Engine_DarkMetal', pivot, [sx * 0.10, 0.74, -0.64], 0.013, 5);
  }

  // --- Sculpted Metallic-Red / Black Fuel Tank ---
  const tankStations = [
    { z: -0.10, pts: roundedRectProfile(0.11, 0.13, 0.09, 0.76, 0.83, 0.89, 0.03) },
    { z:  0.04, pts: roundedRectProfile(0.15, 0.21, 0.15, 0.75, 0.88, 0.99, 0.04) },
    { z:  0.22, pts: roundedRectProfile(0.17, 0.24, 0.17, 0.76, 0.91, 1.03, 0.05) },
    { z:  0.38, pts: roundedRectProfile(0.15, 0.20, 0.14, 0.78, 0.90, 0.98, 0.04) },
    { z:  0.48, pts: roundedRectProfile(0.09, 0.12, 0.08, 0.80, 0.86, 0.91, 0.03) },
  ];
  root.add('Paint_MotoRed', createLoft(tankStations));
  // Black center tank spine & knee grip pads + chrome fuel cap
  root.add('Trim_DarkPlastic', createBeveledBox(0.09, 0.035, 0.48, 0.02, 0.01, 1), { pos: [0, 1.025, 0.19] });
  root.addCyl('Chrome_Mirror', 0.044, 0.046, 0.022, 10, { pos: [0, 1.04, 0.25] });
  for (const sx of [-1, 1]) {
    root.add('Trim_DarkPlastic', createBeveledBox(0.03, 0.10, 0.28, 0.02, 0.008, 1), { pos: [sx * 0.22, 0.86, 0.14] });
    // Sculpted radiator side shrouds
    root.add('Paint_MotoRed', createBeveledBox(0.04, 0.20, 0.22, 0.02, 0.01, 1), {
      pos: [sx * 0.18, 0.72, 0.40],
      rot: [0.22, sx * 0.18, 0],
    });
  }
  // Front radiator core
  root.add('Trim_DarkPlastic', createBeveledBox(0.28, 0.24, 0.05, 0.015, 0.008, 1), { pos: [0, 0.62, 0.43], rot: [0.22, 0, 0] });

  // --- Headlight Cowl + Glowing LED Headlamp + Flyscreen ---
  const cowlStations = [
    { z: 0.48, pts: roundedRectProfile(0.13, 0.15, 0.12, 0.78, 0.92, 1.04, 0.03) },
    { z: 0.62, pts: roundedRectProfile(0.11, 0.13, 0.10, 0.80, 0.91, 1.00, 0.03) },
    { z: 0.70, pts: roundedRectProfile(0.08, 0.09, 0.07, 0.82, 0.89, 0.94, 0.025) },
  ];
  root.add('Paint_MotoRed', createLoft(cowlStations));
  root.add('Glass_Tinted', createBeveledBox(0.22, 0.18, 0.025, 0.03, 0.008), {
    pos: [0, 1.06, 0.56],
    rot: [-0.48, 0, 0],
  });
  const headNode = root.child('Headlights');
  root.addCyl('Chrome_Mirror', 0.095, 0.095, 0.06, 14, { pos: [0, 0.88, 0.68], rot: [Math.PI / 2, 0, 0] });
  headNode.addCyl('Emissive_Headlight', 0.080, 0.080, 0.03, 14, { pos: [0, 0.88, 0.71], rot: [Math.PI / 2, 0, 0] });
  for (const sx of [-0.15, 0.15]) {
    root.addCyl('Emissive_Amber', 0.024, 0.020, 0.05, 8, { pos: [sx, 0.86, 0.60], rot: [0, 0, Math.PI / 2] });
  }

  // --- Front Telescopic Forks + Triple Clamps + Handlebar + Mirrors ---
  root.add('Alloy_Rim', createBeveledBox(0.25, 0.035, 0.10, 0.015, 0.008, 1), { pos: [0, 0.94, 0.51] });
  root.add('Alloy_Rim', createBeveledBox(0.25, 0.035, 0.10, 0.015, 0.008, 1), { pos: [0, 0.76, 0.55] });
  for (const sx of [-0.105, 0.105]) {
    // Upper stanchion (gold anodized) + lower chrome slider
    root.addStraightPipe('Paint_BoatGold', [sx, 0.95, 0.51], [sx, 0.64, 0.61], 0.024, 8);
    root.addStraightPipe('Chrome_Mirror',  [sx, 0.64, 0.61], [sx, 0.33, 0.72], 0.020, 8);
    root.addBox('Engine_DarkMetal', 0.04, 0.07, 0.06, { pos: [sx, 0.33, 0.72] });
  }
  // Curved front fender hugging tire
  root.add('Paint_MotoRed', new THREE.TorusGeometry(0.355, 0.032, 6, 12, Math.PI * 0.52), {
    pos: [0, 0.33, 0.72],
    rot: [0, Math.PI / 2, 0.72],
    scale: [1, 1, 2.2],
  });

  // Handlebar, grips, levers, gauge cluster, mirrors
  root.addTube('Chrome_Mirror', [
    [-0.36, 1.03, 0.42], [-0.14, 1.02, 0.49], [0, 1.00, 0.50], [0.14, 1.02, 0.49], [0.36, 1.03, 0.42],
  ], 0.016, 14, 6);
  for (const sx of [-1, 1]) {
    root.addCyl('Rubber_Tire', 0.022, 0.022, 0.13, 8, {
      pos: [sx * 0.32, 1.03, 0.43],
      rot: [0, sx * 0.28, Math.PI / 2],
    });
    // Brake / clutch lever
    root.addStraightPipe('Alloy_Rim', [sx * 0.24, 1.02, 0.48], [sx * 0.35, 1.01, 0.47], 0.008, 5);
    // Stalked rear-view mirrors
    root.addStraightPipe('Trim_DarkPlastic', [sx * 0.21, 1.03, 0.48], [sx * 0.33, 1.16, 0.50], 0.009, 5);
    root.add('Trim_DarkPlastic', createBeveledBox(0.11, 0.065, 0.035, 0.02, 0.008), {
      pos: [sx * 0.35, 1.17, 0.50],
      rot: [0, sx * -0.18, 0],
    });
    root.addBox('Chrome_Mirror', 0.095, 0.052, 0.012, { pos: [sx * 0.35, 1.17, 0.482], rot: [0, sx * -0.18, 0] });
  }
  // Digital dash cluster
  root.add('Trim_DarkPlastic', createBeveledBox(0.14, 0.05, 0.09, 0.015, 0.008), { pos: [0, 1.00, 0.55], rot: [0.45, 0, 0] });
  root.addBox('Emissive_BulbCyan', 0.10, 0.012, 0.055, { pos: [0, 1.024, 0.54], rot: [0.45, 0, 0] });

  // --- Finned Engine Block + Chrome Exhaust Pipe ---
  root.add('Engine_DarkMetal', createBeveledBox(0.26, 0.24, 0.34, 0.03, 0.015), { pos: [0, 0.45, 0.06] });
  // Angled cylinder block + 7 cooling fins
  root.add('Engine_DarkMetal', createBeveledBox(0.22, 0.22, 0.20, 0.02, 0.01), { pos: [0, 0.62, 0.18], rot: [0.22, 0, 0] });
  for (let i = 0; i < 7; i++) {
    root.addBox('Alloy_Rim', 0.26, 0.012, 0.23, { pos: [0, 0.54 + i * 0.028, 0.17 + i * 0.006], rot: [0.22, 0, 0] });
  }
  // Side clutch & stator round covers + footpegs
  for (const sx of [-1, 1]) {
    root.addCyl('Alloy_Rim', 0.095, 0.095, 0.04, 12, { pos: [sx * 0.14, 0.43, 0.04], rot: [0, 0, Math.PI / 2] });
    root.addCyl('Engine_DarkMetal', 0.06, 0.06, 0.05, 10, { pos: [sx * 0.15, 0.43, 0.04], rot: [0, 0, Math.PI / 2] });
    root.addCyl('Rubber_Tire', 0.016, 0.016, 0.09, 6, { pos: [sx * 0.20, 0.36, -0.06], rot: [0, 0, Math.PI / 2] });
    root.addCyl('Alloy_Rim', 0.014, 0.014, 0.07, 6, { pos: [sx * 0.19, 0.48, -0.36], rot: [0, 0, Math.PI / 2] });
  }
  // Swept chrome exhaust header + angled megaphone muffler on right side
  root.addTube('Chrome_Mirror', [
    [0.06, 0.62, 0.28], [0.14, 0.42, 0.30], [0.17, 0.27, 0.10], [0.19, 0.29, -0.22], [0.21, 0.41, -0.44],
  ], 0.024, 18, 8);
  root.addCyl('Chrome_Mirror', 0.048, 0.036, 0.44, 12, {
    pos: [0.22, 0.50, -0.62],
    rot: [Math.PI / 2 - 0.36, 0, 0],
  });
  root.addCyl('Trim_DarkPlastic', 0.036, 0.036, 0.04, 10, {
    pos: [0.22, 0.58, -0.82],
    rot: [Math.PI / 2 - 0.36, 0, 0],
  });

  // --- Stepped Leather Seat + Tail Cowl ---
  root.add('Seat_BlackLeather', createBeveledBox(0.24, 0.08, 0.38, 0.03, 0.015, 1), { pos: [0, 0.78, -0.24], rot: [-0.06, 0, 0] });
  root.add('Seat_BlackLeather', createBeveledBox(0.21, 0.08, 0.30, 0.03, 0.015, 1), { pos: [0, 0.86, -0.56], rot: [-0.10, 0, 0] });
  const tailStations = [
    { z: -0.84, pts: roundedRectProfile(0.06, 0.08, 0.05, 0.78, 0.84, 0.88, 0.02) },
    { z: -0.54, pts: roundedRectProfile(0.11, 0.14, 0.11, 0.72, 0.79, 0.85, 0.03) },
    { z: -0.18, pts: roundedRectProfile(0.12, 0.15, 0.12, 0.68, 0.74, 0.78, 0.03) },
  ];
  root.add('Paint_MotoRed', createLoft(tailStations));
  // Passenger grab rail
  root.addTube('Trim_DarkPlastic', [
    [-0.10, 0.84, -0.66], [-0.10, 0.89, -0.84], [0.10, 0.89, -0.84], [0.10, 0.84, -0.66],
  ], 0.013, 12, 6);

  // --- Rear Swingarm + Mono-Shock + Chain ---
  for (const sx of [-0.115, 0.115]) {
    root.addStraightPipe('Engine_DarkMetal', [sx, 0.43, -0.18], [sx, 0.33, -0.68], 0.024, 6);
  }
  // Central mono-shock absorber with red coil spring
  root.addStraightPipe('Chrome_Mirror', [0, 0.72, -0.22], [0, 0.42, -0.36], 0.016, 6);
  for (let i = 0; i < 5; i++) {
    const t = 0.18 + i * 0.15;
    root.add('Paint_EcuadorRed', new THREE.TorusGeometry(0.034, 0.009, 4, 8), {
      pos: [0, 0.72 - 0.30 * t, -0.22 - 0.14 * t],
      rot: [Math.PI / 2 - 0.42, 0, 0],
    });
  }
  // Drive chain & guard (left side)
  root.addStraightPipe('Trim_DarkPlastic', [-0.10, 0.41, -0.12], [-0.095, 0.42, -0.68], 0.011, 5);
  root.addStraightPipe('Trim_DarkPlastic', [-0.10, 0.34, -0.12], [-0.095, 0.24, -0.68], 0.011, 5);

  // --- License Plate + Red Taillight + Rear Fender ---
  root.addStraightPipe('Trim_DarkPlastic', [0, 0.79, -0.82], [0, 0.61, -0.94], 0.018, 6);
  root.addBox('Trim_DarkPlastic', 0.16, 0.12, 0.02, { pos: [0, 0.60, -0.95], rot: [0.35, 0, 0] });
  root.addBox('Paint_WhiteGloss', 0.14, 0.095, 0.016, { pos: [0, 0.60, -0.96], rot: [0.35, 0, 0] });
  const tailNode = root.child('Taillights');
  tailNode.add('Emissive_Taillight', createBeveledBox(0.14, 0.055, 0.05, 0.015, 0.008), { pos: [0, 0.82, -0.85] });
  for (const sx of [-0.11, 0.11]) {
    root.addCyl('Emissive_Amber', 0.020, 0.016, 0.045, 8, { pos: [sx, 0.72, -0.89], rot: [0, 0, Math.PI / 2] });
  }

  // --- Front & Rear Spoked Rubber Tires with Brake Discs (y = radius = 0.33) ---
  buildSpokedTwoWheelerWheel(root, 'Wheel_FL', [0, 0.33,  0.72], {
    radius: 0.33, tireWidth: 0.125, rimRatio: 0.68, spokeCount: 10, spokeRadius: 0.005, hubWidth: 0.13, discRadius: 0.16, discSide: -1, caliper: true, latheSegs: 14,
  });
  buildSpokedTwoWheelerWheel(root, 'Wheel_RL', [0, 0.33, -0.68], {
    radius: 0.33, tireWidth: 0.16,  rimRatio: 0.68, spokeCount: 10, spokeRadius: 0.005, hubWidth: 0.15, discRadius: 0.135, discSide: 1, caliper: true, latheSegs: 14,
  });

  return root;
}

// ============================================================================
// 9. VEHICLE 7: LANCHA COSTERA HD (Ecuadorian Coastal/Galápagos Speedboat)
// ============================================================================

/**
 * Symmetric V-hull cross-section profile (10 CCW points) for a realistic fiberglass speedboat.
 */
function vHullProfile(halfBeam, yKeel, yChine, yGunwale, chineRatio = 0.86) {
  const xc = halfBeam * chineRatio;
  const xMid = halfBeam * 0.45;
  const yMid = yKeel + (yChine - yKeel) * 0.42;
  return [
    [0, yKeel],
    [xMid, yMid],
    [xc, yChine],
    [halfBeam, yGunwale * 0.72 + yChine * 0.28],
    [halfBeam * 0.96, yGunwale],
    [0, yGunwale - 0.04],
    [-halfBeam * 0.96, yGunwale],
    [-halfBeam, yGunwale * 0.72 + yChine * 0.28],
    [-xc, yChine],
    [-xMid, yMid],
  ];
}

function buildLanchaCosteraHD() {
  const root = new PartCollector('LanchaCostera_HD');

  // --- Sculpted Fiberglass V-Hull (White upper topsides + Navy lower hull) ---
  const hullStations = [
    { z: -2.42, pts: vHullProfile(1.06, 0.02, 0.32, 0.88, 0.88) },
    { z: -1.45, pts: vHullProfile(1.12, 0.00, 0.31, 0.90, 0.88) },
    { z: -0.25, pts: vHullProfile(1.14, 0.00, 0.32, 0.92, 0.87) },
    { z:  0.95, pts: vHullProfile(1.08, 0.02, 0.35, 0.96, 0.85) },
    { z:  1.95, pts: vHullProfile(0.84, 0.08, 0.42, 1.02, 0.80) },
    { z:  2.65, pts: vHullProfile(0.46, 0.22, 0.56, 1.08, 0.74) },
    { z:  3.08, pts: vHullProfile(0.10, 0.48, 0.78, 1.12, 0.65) },
  ];
  root.add('Paint_WhiteGloss', createLoft(hullStations));

  // Navy lower V-hull bottom (slightly proud of waterline)
  const lowerHullStations = [
    { z: -2.43, pts: vHullProfile(0.97, 0.00, 0.30, 0.44, 0.92) },
    { z: -1.45, pts: vHullProfile(1.03, 0.00, 0.29, 0.44, 0.92) },
    { z: -0.25, pts: vHullProfile(1.05, 0.00, 0.30, 0.45, 0.91) },
    { z:  0.95, pts: vHullProfile(0.98, 0.01, 0.33, 0.48, 0.89) },
    { z:  1.95, pts: vHullProfile(0.73, 0.07, 0.40, 0.55, 0.84) },
    { z:  2.62, pts: vHullProfile(0.38, 0.21, 0.54, 0.68, 0.78) },
    { z:  3.04, pts: vHullProfile(0.08, 0.47, 0.74, 0.84, 0.70) },
  ];
  root.add('Paint_Navy', createLoft(lowerHullStations));

  // Maritime Navy & Gold sheer stripes + black rubber rub-rail along both sides
  for (const sx of [-1, 1]) {
    root.addTube('Paint_Navy', [
      [sx * 1.06, 0.72, -2.40], [sx * 1.14, 0.74, -0.25], [sx * 1.06, 0.78, 1.05], [sx * 0.78, 0.86, 2.05], [sx * 0.14, 0.98, 3.00],
    ], 0.042, 12, 5);
    root.addTube('Paint_BoatGold', [
      [sx * 1.06, 0.64, -2.40], [sx * 1.13, 0.66, -0.25], [sx * 1.05, 0.70, 1.05], [sx * 0.77, 0.78, 2.05], [sx * 0.14, 0.91, 2.98],
    ], 0.024, 12, 5);
    root.addTube('Rubber_Tire', [
      [sx * 1.04, 0.88, -2.42], [sx * 1.12, 0.92, -0.25], [sx * 1.06, 0.96, 0.95], [sx * 0.82, 1.02, 1.95], [sx * 0.44, 1.08, 2.65], [0, 1.12, 3.09],
    ], 0.032, 14, 5);
  }

  // Non-skid teak-accent cockpit deck & recessed gunwale coaming
  root.add('Wood_Pine', createBeveledBox(1.56, 0.06, 3.70, 0.04, 0.015, 1), { pos: [0, 0.84, -0.32] });
  for (const sx of [-0.96, 0.96]) {
    root.add('Paint_WhiteGloss', createBeveledBox(0.18, 0.12, 3.55, 0.03, 0.015, 1), { pos: [sx, 0.91, -0.52] });
  }
  // Stern transom wall
  root.add('Paint_WhiteGloss', createBeveledBox(2.04, 0.24, 0.16, 0.03, 0.015, 1), { pos: [0, 0.93, -2.38] });

  // --- Curved Transparent Tinted Wrap-Around Windshield ---
  const wsCurvePts = [
    [-0.90, 0.45], [-0.88, 0.82], [-0.72, 1.06], [-0.36, 1.20], [0, 1.24],
    [0.36, 1.20], [0.72, 1.06], [0.88, 0.82], [0.90, 0.45],
  ];
  for (let i = 0; i < wsCurvePts.length - 1; i++) {
    const [x1, z1] = wsCurvePts[i];
    const [x2, z2] = wsCurvePts[i + 1];
    const dx = x2 - x1;
    const dz = z2 - z1;
    const segLen = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    root.addBox('Glass_Cockpit', 0.025, 0.46, segLen + 0.015, {
      pos: [(x1 + x2) * 0.5, 1.18, (z1 + z2) * 0.5],
      rot: [0, yaw, 0],
    });
    // Top & bottom chrome windshield frame tubes
    root.addStraightPipe('Chrome_Mirror', [x1, 1.42, z1 - 0.06], [x2, 1.42, z2 - 0.06], 0.018, 5);
    root.addStraightPipe('Chrome_Mirror', [x1, 0.95, z1],        [x2, 0.95, z2],        0.020, 5);
  }
  // Windshield corner mullions
  for (const [mx, mz] of [[-0.90, 0.45], [-0.72, 1.06], [0.72, 1.06], [0.90, 0.45]]) {
    root.addStraightPipe('Chrome_Mirror', [mx, 0.95, mz], [mx, 1.42, mz - 0.06], 0.018, 6);
  }

  // --- Center Steering Console with Wheel, Gauges & Throttle ---
  root.add('Paint_WhiteGloss', createBeveledBox(0.76, 0.62, 0.54, 0.05, 0.02), { pos: [0, 1.14, 0.42] });
  root.add('Trim_DarkPlastic', createBeveledBox(0.68, 0.28, 0.14, 0.03, 0.015), { pos: [0, 1.32, 0.22], rot: [0.35, 0, 0] });
  // Marine GPS screen & glowing dial gauges
  root.addBox('Emissive_BulbCyan', 0.22, 0.13, 0.02, { pos: [-0.14, 1.35, 0.14], rot: [0.35, 0, 0] });
  for (const gx of [0.06, 0.18, 0.28]) {
    root.addCyl('Chrome_Mirror', 0.044, 0.044, 0.025, 10, { pos: [gx, 1.35, 0.15], rot: [Math.PI / 2 + 0.35, 0, 0] });
    root.addCyl('Emissive_Amber', 0.034, 0.034, 0.028, 10, { pos: [gx, 1.35, 0.145], rot: [Math.PI / 2 + 0.35, 0, 0] });
  }
  // Stainless 5-spoke marine steering wheel
  const wheelPos = [0.14, 1.24, 0.04];
  root.add('Chrome_Mirror', new THREE.TorusGeometry(0.16, 0.018, 8, 16), { pos: wheelPos, rot: [0.32, 0, 0] });
  root.addCyl('Trim_DarkPlastic', 0.045, 0.05, 0.08, 10, { pos: [0.14, 1.25, 0.10], rot: [Math.PI / 2 + 0.32, 0, 0] });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    root.addStraightPipe('Chrome_Mirror', wheelPos, [
      wheelPos[0] + Math.cos(a) * 0.15,
      wheelPos[1] + Math.sin(a) * 0.14,
      wheelPos[2] - Math.sin(a) * 0.045,
    ], 0.009, 5);
  }
  // Chrome throttle lever + red knob
  root.addStraightPipe('Chrome_Mirror', [0.39, 1.24, 0.24], [0.41, 1.44, 0.34], 0.012, 6);
  root.addSphere('Paint_EcuadorRed', 0.028, 8, 6, { pos: [0.41, 1.45, 0.34] });

  // --- Cushioned Bow & Stern Bench Seats + Helm Bench ---
  // Bow U-shaped lounge cushions
  root.add('Cushion_Cream', createBeveledBox(0.92, 0.14, 0.85, 0.04, 0.02, 1), { pos: [0, 0.96, 1.98] });
  for (const sx of [-0.62, 0.62]) {
    root.add('Cushion_Cream', createBeveledBox(0.38, 0.14, 0.96, 0.04, 0.02, 1), { pos: [sx, 0.96, 1.44] });
    root.add('Paint_Navy', createBeveledBox(0.10, 0.18, 0.92, 0.03, 0.015, 1), { pos: [sx * 1.32, 1.06, 1.44] });
  }
  // Captain's leaning post / helm seat
  root.add('Cushion_Cream', createBeveledBox(0.94, 0.14, 0.42, 0.04, 0.02, 1), { pos: [0, 1.08, -0.46] });
  root.add('Cushion_Cream', createBeveledBox(0.92, 0.30, 0.12, 0.04, 0.02, 1), { pos: [0, 1.32, -0.66], rot: [-0.15, 0, 0] });
  for (const sx of [-0.40, 0.40]) {
    root.addStraightPipe('Chrome_Mirror', [sx, 0.84, -0.34], [sx, 1.08, -0.34], 0.018, 5);
    root.addStraightPipe('Chrome_Mirror', [sx, 0.84, -0.62], [sx, 1.32, -0.68], 0.018, 5);
  }
  // Stern aft cushioned bench seat
  root.add('Cushion_Cream', createBeveledBox(1.66, 0.16, 0.48, 0.04, 0.02, 1), { pos: [0, 0.98, -1.78] });
  root.add('Cushion_Cream', createBeveledBox(1.66, 0.34, 0.12, 0.04, 0.02, 1), { pos: [0, 1.18, -2.02], rot: [-0.16, 0, 0] });
  root.add('Paint_Navy', createBeveledBox(1.68, 0.06, 0.13, 0.02, 0.01, 1), { pos: [0, 1.34, -2.05] });

  // --- Chrome Bow Rails & Deck Cleats ---
  for (const sx of [-1, 1]) {
    root.addTube('Chrome_Mirror', [
      [sx * 0.84, 1.14, 1.35], [sx * 0.68, 1.24, 2.05], [sx * 0.34, 1.30, 2.66], [sx * 0.08, 1.32, 2.94],
    ], 0.017, 14, 6);
    root.addStraightPipe('Chrome_Mirror', [sx * 0.84, 0.96, 1.35], [sx * 0.84, 1.14, 1.35], 0.014, 6);
    root.addStraightPipe('Chrome_Mirror', [sx * 0.68, 1.02, 2.05], [sx * 0.68, 1.24, 2.05], 0.014, 6);
    root.addStraightPipe('Chrome_Mirror', [sx * 0.34, 1.08, 2.66], [sx * 0.34, 1.30, 2.66], 0.014, 6);
    // Mooring cleats
    root.addBox('Chrome_Mirror', 0.04, 0.035, 0.16, { pos: [sx * 0.98, 0.98, -1.95] });
    root.addBox('Chrome_Mirror', 0.04, 0.035, 0.16, { pos: [sx * 0.72, 1.06,  2.15] });
  }

  // --- Bimini Shade Frame & Navy Canopy ---
  for (const sx of [-0.94, 0.94]) {
    root.addStraightPipe('Chrome_Mirror', [sx, 0.94, -0.78], [sx, 2.04, -0.18], 0.018, 6);
    root.addStraightPipe('Chrome_Mirror', [sx, 0.94, -0.78], [sx, 2.04, -1.68], 0.018, 6);
    root.addStraightPipe('Chrome_Mirror', [sx, 1.44, -1.20], [sx, 0.94, -1.92], 0.014, 6);
  }
  root.addStraightPipe('Chrome_Mirror', [-0.94, 2.04, -0.18], [0.94, 2.04, -0.18], 0.018, 6);
  root.addStraightPipe('Chrome_Mirror', [-0.94, 2.04, -1.68], [0.94, 2.04, -1.68], 0.018, 6);
  const biminiStations = [
    { z: -1.72, pts: [[-0.96, 2.03], [-0.48, 2.11], [0, 2.14], [0.48, 2.11], [0.96, 2.03], [0.96, 2.00], [0, 2.11], [-0.96, 2.00]] },
    { z: -0.14, pts: [[-0.96, 2.03], [-0.48, 2.11], [0, 2.14], [0.48, 2.11], [0.96, 2.03], [0.96, 2.00], [0, 2.11], [-0.96, 2.00]] },
  ];
  root.add('Paint_Navy', createLoft(biminiStations));

  // --- Navigation Lights (Port Red, Starboard Green, Bow Lamp, Stern Mast) ---
  const headNode = root.child('Headlights');
  headNode.addCyl('Emissive_Headlight', 0.065, 0.065, 0.05, 10, { pos: [0, 1.10, 3.04], rot: [Math.PI / 2, 0, 0] });
  root.addStraightPipe('Chrome_Mirror', [0.82, 0.98, -2.32], [0.82, 1.62, -2.32], 0.012, 6);
  headNode.addSphere('Emissive_Headlight', 0.042, 8, 6, { pos: [0.82, 1.64, -2.32] });

  const tailNode = root.child('Taillights');
  tailNode.addSphere('Emissive_Taillight', 0.055, 8, 6, { pos: [-0.88, 1.02, 1.42] }); // Port Red
  root.addSphere('Emissive_NavGreen',      0.055, 8, 6, { pos: [ 0.88, 1.02, 1.42] }); // Starboard Green

  // --- Detailed Rear Outboard Motor with 3-Blade Propeller ---
  // Transom clamp bracket + tilt cylinders
  root.add('Engine_DarkMetal', createBeveledBox(0.32, 0.28, 0.16, 0.02, 0.01), { pos: [0, 0.86, -2.50] });
  for (const sx of [-0.10, 0.10]) {
    root.addStraightPipe('Chrome_Mirror', [sx, 0.72, -2.44], [sx, 0.94, -2.62], 0.016, 6);
  }
  // Sculpted aerodynamic outboard cowling
  const motorCowl = [
    { z: -2.98, pts: roundedRectProfile(0.14, 0.18, 0.14, 0.96, 1.16, 1.32, 0.04) },
    { z: -2.68, pts: roundedRectProfile(0.17, 0.22, 0.18, 0.92, 1.18, 1.38, 0.05) },
    { z: -2.48, pts: roundedRectProfile(0.14, 0.18, 0.15, 0.94, 1.14, 1.30, 0.04) },
  ];
  root.add('Paint_Navy', createLoft(motorCowl));
  root.addBox('Paint_BoatGold', 0.45, 0.045, 0.36, { pos: [0, 1.16, -2.72] });
  root.addBox('Paint_WhiteGloss', 0.44, 0.06, 0.32, { pos: [0, 1.23, -2.72] });
  // Lower leg, cavitation plate, skeg & torpedo gearcase
  root.add('Engine_DarkMetal', createBeveledBox(0.12, 0.68, 0.24, 0.03, 0.01), { pos: [0, 0.62, -2.66] });
  root.add('Engine_DarkMetal', createBeveledBox(0.28, 0.03, 0.34, 0.02, 0.008), { pos: [0, 0.42, -2.68] });
  root.add('Engine_DarkMetal', createBeveledBox(0.03, 0.20, 0.18, 0.01, 0.005), { pos: [0, 0.16, -2.66] });
  root.addCyl('Engine_DarkMetal', 0.065, 0.055, 0.36, 12, { pos: [0, 0.28, -2.70], rot: [Math.PI / 2, 0, 0] });
  // 3-Blade Propeller
  root.addCyl('Alloy_Rim', 0.045, 0.038, 0.10, 10, { pos: [0, 0.28, -2.92], rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const bx = Math.cos(a) * 0.12;
    const by = 0.28 + Math.sin(a) * 0.12;
    root.add('Alloy_Rim', createBeveledBox(0.16, 0.065, 0.016, 0.02, 0.005), {
      pos: [bx, by, -2.92],
      rot: [0.35, 0, a],
    });
  }

  return root;
}

// ============================================================================
// 10. VEHICLE 8: BICICLETA URBANA HD (Andean Road/MTB Bicycle)
// ============================================================================

function buildBicicletaUrbanaHD() {
  const root = new PartCollector('BicicletaUrbana_HD');

  // --- Diamond Aluminum Frame (Top Tube, Down Tube, Seat Tube, Stays) ---
  const headBot = [0, 0.72,  0.41];
  const headTop = [0, 0.87,  0.37];
  const bb      = [0, 0.35, -0.07];
  const seatTop = [0, 0.82, -0.18];
  const seatMid = [0, 0.78, -0.17];
  const rearL   = [-0.062, 0.35, -0.54];
  const rearR   = [ 0.062, 0.35, -0.54];

  root.addStraightPipe('Paint_BikeEmerald', headBot, headTop, 0.023, 10); // Head tube
  root.addStraightPipe('Paint_BikeEmerald', [0, 0.84, 0.38], seatMid, 0.018, 8); // Top tube
  root.addStraightPipe('Paint_BikeEmerald', [0, 0.74, 0.40], bb, 0.022, 8); // Down tube
  root.addStraightPipe('Paint_BikeEmerald', bb, seatTop, 0.019, 8); // Seat tube
  root.addCyl('Engine_DarkMetal', 0.028, 0.028, 0.085, 10, { pos: bb, rot: [0, 0, Math.PI / 2] }); // Bottom bracket

  // Chainstays & seatstays
  root.addStraightPipe('Paint_BikeEmerald', [-0.026, 0.35, -0.07], rearL, 0.012, 6);
  root.addStraightPipe('Paint_BikeEmerald', [ 0.026, 0.35, -0.07], rearR, 0.012, 6);
  root.addStraightPipe('Paint_BikeEmerald', [-0.018, 0.78, -0.17], rearL, 0.010, 6);
  root.addStraightPipe('Paint_BikeEmerald', [ 0.018, 0.78, -0.17], rearR, 0.010, 6);

  // Water bottle cage & yellow sports bottle on down tube
  root.addCyl('Paint_EcuadorYellow', 0.036, 0.036, 0.19, 10, { pos: [0, 0.58, 0.13], rot: [-0.88, 0, 0] });
  root.addCyl('Trim_DarkPlastic', 0.022, 0.034, 0.04, 10, { pos: [0, 0.65, 0.21], rot: [-0.88, 0, 0] });

  // --- Front Suspension Fork ---
  root.add('Trim_DarkPlastic', createBeveledBox(0.13, 0.032, 0.05, 0.012, 0.006), { pos: [0, 0.71, 0.42] });
  for (const sx of [-0.056, 0.056]) {
    root.addStraightPipe('Chrome_Mirror',    [sx, 0.71, 0.42], [sx, 0.54, 0.475], 0.015, 8);
    root.addStraightPipe('Trim_DarkPlastic', [sx, 0.54, 0.475], [sx, 0.35, 0.54], 0.019, 8);
  }
  // Fork brace arch
  root.add('Trim_DarkPlastic', new THREE.TorusGeometry(0.058, 0.011, 5, 10, Math.PI), {
    pos: [0, 0.54, 0.48],
    rot: [0.30, 0, 0],
  });

  // --- Stem, Riser Handlebars, Grips, Brake Levers & LED Bike Light ---
  root.addStraightPipe('Trim_DarkPlastic', headTop, [0, 0.96, 0.35], 0.016, 8);
  root.addStraightPipe('Trim_DarkPlastic', [0, 0.96, 0.35], [0, 0.98, 0.41], 0.017, 8);
  root.addTube('Trim_DarkPlastic', [
    [-0.32, 1.00, 0.35], [-0.12, 0.99, 0.40], [0, 0.98, 0.41], [0.12, 0.99, 0.40], [0.32, 1.00, 0.35],
  ], 0.012, 14, 6);
  for (const sx of [-1, 1]) {
    root.addCyl('Rubber_Tire', 0.017, 0.017, 0.12, 8, {
      pos: [sx * 0.27, 1.00, 0.365],
      rot: [0, sx * 0.22, Math.PI / 2],
    });
    // Brake levers
    root.addStraightPipe('Alloy_Rim', [sx * 0.18, 0.99, 0.40], [sx * 0.27, 0.97, 0.41], 0.006, 5);
  }
  // Front handlebar LED headlight
  const headNode = root.child('Headlights');
  root.addCyl('Trim_DarkPlastic', 0.024, 0.024, 0.075, 10, { pos: [0, 1.02, 0.43], rot: [Math.PI / 2, 0, 0] });
  headNode.addCyl('Emissive_Headlight', 0.021, 0.021, 0.016, 10, { pos: [0, 1.02, 0.47], rot: [Math.PI / 2, 0, 0] });

  // --- Contoured Saddle + Seatpost ---
  root.addStraightPipe('Alloy_Rim', seatTop, [0, 0.97, -0.215], 0.013, 8);
  root.addCyl('Trim_DarkPlastic', 0.022, 0.022, 0.026, 8, { pos: seatTop });
  const saddleStations = [
    { z: -0.34, pts: roundedRectProfile(0.068, 0.074, 0.060, 0.97, 0.99, 1.01, 0.015) },
    { z: -0.22, pts: roundedRectProfile(0.044, 0.048, 0.038, 0.97, 0.99, 1.005, 0.012) },
    { z: -0.09, pts: roundedRectProfile(0.018, 0.022, 0.016, 0.975, 0.99, 1.00, 0.008) },
  ];
  root.add('Seat_BlackLeather', createLoft(saddleStations));

  // --- Chainring + Crankset + Pedals + Chain + Rear Cassette ---
  root.addCyl('Alloy_Rim', 0.095, 0.095, 0.008, 16, { pos: [0.052, 0.35, -0.07], rot: [0, 0, Math.PI / 2] });
  root.addCyl('Engine_DarkMetal', 0.068, 0.068, 0.010, 12, { pos: [0.052, 0.35, -0.07], rot: [0, 0, Math.PI / 2] });
  // Right crank down-forward, left crank up-back
  root.addStraightPipe('Engine_DarkMetal', [ 0.062, 0.35, -0.07], [ 0.068, 0.21,  0.03], 0.011, 6);
  root.addStraightPipe('Engine_DarkMetal', [-0.062, 0.35, -0.07], [-0.068, 0.49, -0.17], 0.011, 6);
  // Platform pedals + amber reflectors
  root.add('Trim_DarkPlastic', createBeveledBox(0.095, 0.022, 0.085, 0.008, 0.004), { pos: [ 0.115, 0.21,  0.03] });
  root.add('Trim_DarkPlastic', createBeveledBox(0.095, 0.022, 0.085, 0.008, 0.004), { pos: [-0.115, 0.49, -0.17] });
  root.addBox('Emissive_Amber', 0.05, 0.012, 0.012, { pos: [ 0.115, 0.21,  0.075] });
  root.addBox('Emissive_Amber', 0.05, 0.012, 0.012, { pos: [-0.115, 0.49, -0.215] });
  // Chain runs + rear cassette
  root.addStraightPipe('Engine_DarkMetal', [0.052, 0.44, -0.07], [0.044, 0.40, -0.54], 0.006, 5);
  root.addStraightPipe('Engine_DarkMetal', [0.052, 0.26, -0.07], [0.044, 0.30, -0.54], 0.006, 5);
  root.addCyl('Alloy_Rim', 0.052, 0.052, 0.024, 12, { pos: [0.042, 0.35, -0.54], rot: [0, 0, Math.PI / 2] });

  // --- Rear Pannier Rack + Rear Safety Taillight ---
  for (const sx of [-0.072, 0.072]) {
    root.addStraightPipe('Trim_DarkPlastic', [sx, 0.74, -0.34], [sx, 0.74, -0.74], 0.008, 6);
    root.addStraightPipe('Trim_DarkPlastic', [sx, 0.74, -0.72], [sx * 0.88, 0.36, -0.54], 0.007, 6);
    root.addStraightPipe('Trim_DarkPlastic', [sx, 0.74, -0.46], [sx * 0.88, 0.36, -0.54], 0.007, 6);
    root.addStraightPipe('Trim_DarkPlastic', [sx, 0.74, -0.34], [sx * 0.45, 0.77, -0.18], 0.007, 6);
  }
  for (const rz of [-0.36, -0.54, -0.73]) {
    root.addStraightPipe('Trim_DarkPlastic', [-0.072, 0.74, rz], [0.072, 0.74, rz], 0.007, 6);
  }
  const tailNode = root.child('Taillights');
  tailNode.add('Emissive_Taillight', createBeveledBox(0.06, 0.032, 0.024, 0.008, 0.004), { pos: [0, 0.74, -0.755] });

  // --- Slim Spoked Wheels with Rubber Tires & Disc Rotors (y = radius = 0.35) ---
  buildSpokedTwoWheelerWheel(root, 'Wheel_FL', [0, 0.35,  0.54], {
    radius: 0.35, tireWidth: 0.052, rimRatio: 0.84, spokeCount: 12, spokeRadius: 0.0028, hubWidth: 0.095, discRadius: 0.095, discSide: -1, caliper: true, latheSegs: 16,
  });
  buildSpokedTwoWheelerWheel(root, 'Wheel_RL', [0, 0.35, -0.54], {
    radius: 0.35, tireWidth: 0.052, rimRatio: 0.84, spokeCount: 12, spokeRadius: 0.0028, hubWidth: 0.11, discRadius: 0.095, discSide: -1, caliper: true, latheSegs: 16,
  });

  return root;
}

// ============================================================================
// 8. GLTF 2.0 BINARY (.GLB) SERIALIZER
// ============================================================================

function exportCollectorsToGLB(rootCollectors) {
  const gltf = {
    asset: { version: '2.0', generator: 'Cronicas-de-Carondelet HD Vehicle Sculptor' },
    scene: 0,
    scenes: [{ name: 'EcuadorHDVehicles', nodes: [] }],
    nodes: [],
    meshes: [],
    materials: [],
    accessors: [],
    bufferViews: [],
    buffers: [{ byteLength: 0 }],
  };

  // Build glTF 2.0 PBR materials
  for (const name of MAT_NAMES) {
    const def = MAT_DEFS[name];
    const mat = {
      name,
      pbrMetallicRoughness: {
        baseColorFactor: hexToLinearRGBA(def.color, def.alpha ?? 1.0),
        metallicFactor: def.metallic ?? 0.0,
        roughnessFactor: def.roughness ?? 0.5,
      },
    };
    if (def.emissive) mat.emissiveFactor = def.emissive;
    if (def.blend) mat.alphaMode = 'BLEND';
    if (def.doubleSided) mat.doubleSided = true;
    gltf.materials.push(mat);
  }

  const chunks = [];
  let byteOffset = 0;

  function appendBufferView(typedArray, target) {
    const bytes = new Uint8Array(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
    const pad = (4 - (byteOffset % 4)) % 4;
    if (pad > 0) {
      chunks.push(new Uint8Array(pad));
      byteOffset += pad;
    }
    const bvIdx = gltf.bufferViews.length;
    gltf.bufferViews.push({
      buffer: 0,
      byteOffset,
      byteLength: bytes.byteLength,
      target,
    });
    chunks.push(bytes);
    byteOffset += bytes.byteLength;
    return bvIdx;
  }

  const stats = {};

  function serializeCollector(col, vehicleName) {
    const nodeIdx = gltf.nodes.length;
    const node = { name: col.name };
    if (col.translation[0] !== 0 || col.translation[1] !== 0 || col.translation[2] !== 0) {
      node.translation = col.translation;
    }
    gltf.nodes.push(node);

    // Build mesh primitives for this node (1 merged primitive per material)
    const primitives = [];
    for (const [matName, geos] of col.buckets.entries()) {
      if (geos.length === 0) continue;
      const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      const posAttr = merged.getAttribute('position');
      const normAttr = merged.getAttribute('normal');
      const count = posAttr.count;
      const tris = count / 3;
      stats[vehicleName] = (stats[vehicleName] || 0) + tris;

      const posArr = new Float32Array(posAttr.array);
      const normArr = new Float32Array(normAttr.array);

      // Compute exact min/max bounds required by glTF 2.0
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < count; i++) {
        const x = posArr[i * 3];
        const y = posArr[i * 3 + 1];
        const z = posArr[i * 3 + 2];
        if (x < min[0]) min[0] = x;
        if (y < min[1]) min[1] = y;
        if (z < min[2]) min[2] = z;
        if (x > max[0]) max[0] = x;
        if (y > max[1]) max[1] = y;
        if (z > max[2]) max[2] = z;
      }

      const posBV = appendBufferView(posArr, 34962);
      const posAcc = gltf.accessors.length;
      gltf.accessors.push({
        bufferView: posBV,
        componentType: 5126, // FLOAT
        count,
        type: 'VEC3',
        min,
        max,
      });

      const normBV = appendBufferView(normArr, 34962);
      const normAcc = gltf.accessors.length;
      gltf.accessors.push({
        bufferView: normBV,
        componentType: 5126,
        count,
        type: 'VEC3',
      });

      primitives.push({
        attributes: { POSITION: posAcc, NORMAL: normAcc },
        material: MAT_INDEX.get(matName),
      });

      if (geos.length > 1) merged.dispose();
      geos.forEach((g) => g.dispose());
    }

    if (primitives.length > 0) {
      node.mesh = gltf.meshes.length;
      gltf.meshes.push({ name: `${col.name}_Mesh`, primitives });
    }

    if (col.children.length > 0) {
      node.children = col.children.map((ch) => serializeCollector(ch, vehicleName));
    }

    return nodeIdx;
  }

  for (const col of rootCollectors) {
    const idx = serializeCollector(col, col.name);
    gltf.scenes[0].nodes.push(idx);
  }

  // Pad final binary buffer to 4 bytes
  const binPad = (4 - (byteOffset % 4)) % 4;
  if (binPad > 0) {
    chunks.push(new Uint8Array(binPad));
    byteOffset += binPad;
  }
  gltf.buffers[0].byteLength = byteOffset;

  const binBuf = Buffer.concat(chunks);
  let jsonStr = JSON.stringify(gltf);
  const jsonBytes = Buffer.from(jsonStr, 'utf8');
  const jsonPad = (4 - (jsonBytes.length % 4)) % 4;
  const jsonBuf = jsonPad > 0 ? Buffer.concat([jsonBytes, Buffer.alloc(jsonPad, 0x20)]) : jsonBytes;

  const totalLen = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // 'glTF'
  header.writeUInt32LE(2, 4);          // version 2
  header.writeUInt32LE(totalLen, 8);

  const jsonChunkHdr = Buffer.alloc(8);
  jsonChunkHdr.writeUInt32LE(jsonBuf.length, 0);
  jsonChunkHdr.writeUInt32LE(0x4e4f534a, 4); // 'JSON'

  const binChunkHdr = Buffer.alloc(8);
  binChunkHdr.writeUInt32LE(binBuf.length, 0);
  binChunkHdr.writeUInt32LE(0x004e4942, 4); // 'BIN\0'

  return {
    glb: Buffer.concat([header, jsonChunkHdr, jsonBuf, binChunkHdr, binBuf]),
    stats,
    materialCount: gltf.materials.length,
    nodeCount: gltf.nodes.length,
  };
}

// ============================================================================
// 9. MAIN EXECUTION & GLTFPACK COMPRESSION
// ============================================================================

mkdirSync(OUT_DIR, { recursive: true });

const vehicles = [
  buildTaxiQuitoHD(),
  buildCamioneta4x4HD(),
  buildChivaRumberaHD(),
  buildHelicopteroTricolorHD(),
  buildCocheMaderaHD(),
  buildMotoEcuatorianaHD(),
  buildLanchaCosteraHD(),
  buildBicicletaUrbanaHD(),
];

const { glb, stats, materialCount, nodeCount } = exportCollectorsToGLB(vehicles);
writeFileSync(RAW_PATH, glb);

const rawKB = (statSync(RAW_PATH).size / 1024).toFixed(1);
console.log(`[HD Vehicles] Raw GLB written: ${rawKB} KB (${nodeCount} nodes, ${materialCount} PBR materials)`);

try {
  execFileSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['--yes', 'gltfpack', '-cc', '-kn', '-km', '-i', RAW_PATH, '-o', OUT_PATH],
    { stdio: 'inherit', shell: process.platform === 'win32' },
  );
} finally {
  try {
    unlinkSync(RAW_PATH);
  } catch {
    // ignore cleanup error
  }
}

const outKB = (statSync(OUT_PATH).size / 1024).toFixed(1);
const totalTris = Object.values(stats).reduce((a, b) => a + b, 0);
console.log(`[HD Vehicles] Compressed GLB: ${OUT_PATH}`);
console.log(`[HD Vehicles] Size: ${outKB} KB (raw ${rawKB} KB) | Total triangles: ${totalTris}`);
for (const [name, tris] of Object.entries(stats)) {
  console.log(`  - ${name}: ${tris} triangles`);
}
