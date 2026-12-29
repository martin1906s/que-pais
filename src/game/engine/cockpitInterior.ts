import * as THREE from 'three';

export interface CockpitUpdateInput {
  speedMps: number;
  gear: number;
  steerInput: number;
  braking: boolean;
  nightFactor: number;
  raining: boolean;
  visible: boolean;
}

interface RainDropletSlot {
  x: number;
  y: number;
  fallSpeed: number;
  scaleX: number;
  scaleY: number;
  respawnTimer: number;
  active: boolean;
}

const _dropMatrix = new THREE.Matrix4();

const DROPLET_COUNT = 28;
const MAX_SPEED_KMH = 140;
const NEEDLE_MIN_ANGLE = 2.25; // bottom-left (0 km/h or 0 RPM)
const NEEDLE_MAX_ANGLE = -2.25; // bottom-right (140 km/h or redline)
const MAX_STEER_WHEEL_RAD = 1.48;
const WIPER_MAX_SWEEP_RAD = 1.45;
const WIPER_CYCLE_SPEED = 4.6; // rad/s for sinusoidal sweep
const WIPER_BLADE_RADIUS = 0.44;
const WIPER_LEFT_PIVOT_X = -0.34;
const WIPER_RIGHT_PIVOT_X = 0.16;
const WIPER_PIVOT_Y = -0.35;
const WINDSHIELD_Z = -0.685;

// Gear top speeds in km/h for gears 1..4
const GEAR_TOP_KMH = [36, 68, 104, 145];

const clamp = (value: number, min: number, max: number): number =>
  value < min ? min : value > max ? max : value;

const damp = (current: number, target: number, lambda: number, dt: number): number =>
  current + (target - current) * (1 - Math.exp(-lambda * dt));

/**
 * 1st-Person Interactive 3D Cockpit & Windshield Rain system.
 * Mount `cockpit.group` directly onto the active `THREE.PerspectiveCamera`
 * at local origin `(0, 0, 0)` so it frames the driver view without blocking the road.
 */
export class CockpitInterior {
  readonly group: THREE.Group;
  readonly charmPivot: THREE.Group;
  readonly wiperLeft: THREE.Group;
  readonly wiperRight: THREE.Group;

  private readonly steeringWheelPivot: THREE.Group;
  private readonly speedNeedlePivot: THREE.Group;
  private readonly rpmNeedlePivot: THREE.Group;
  private readonly rainMesh: THREE.InstancedMesh;
  private readonly rainMaterial: THREE.MeshStandardMaterial;

  private readonly speedBacklightMat: THREE.MeshStandardMaterial;
  private readonly rpmBacklightMat: THREE.MeshStandardMaterial;
  private readonly dashAccentMat: THREE.MeshStandardMaterial;
  private readonly needleMat: THREE.MeshStandardMaterial;
  private readonly tickMat: THREE.MeshStandardMaterial;

  private readonly droplets: RainDropletSlot[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  // Runtime kinematic state (zero per-frame allocations)
  private steerAngle = 0;
  private speedNeedleAngle = NEEDLE_MIN_ANGLE;
  private rpmNeedleAngle = NEEDLE_MIN_ANGLE;

  private charmAngle = 0;
  private charmAngularVel = 0;
  private charmPitch = 0;
  private charmPitchVel = 0;

  private wiperPhase = 0;
  private wiperAngle = 0;
  private prevWiperAngle = 0;
  private rainBlend = 0;
  private rngState = 0x51a7c3d9;
  private disposed = false;

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'cockpitInterior';
    this.group.visible = false;

    // Shared PBR materials
    const leatherMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1c1c20,
        roughness: 0.84,
        metalness: 0.06,
      }),
    );
    const darkTrimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x111216,
        roughness: 0.68,
        metalness: 0.14,
      }),
    );
    const brushedMetalMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x6c727d,
        roughness: 0.34,
        metalness: 0.78,
      }),
    );
    const pillarMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x26262b,
        roughness: 0.88,
        metalness: 0.04,
      }),
    );
    const mirrorGlassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x8ea4b8,
        roughness: 0.08,
        metalness: 0.92,
      }),
    );
    const wiperRubberMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0d0e11,
        roughness: 0.62,
        metalness: 0.18,
      }),
    );

    // Ecuadorian tricolor materials
    const ecuadorYellowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffd100,
        roughness: 0.48,
        metalness: 0.08,
      }),
    );
    const ecuadorBlueMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0033a0,
        roughness: 0.5,
        metalness: 0.08,
      }),
    );
    const ecuadorRedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xef3340,
        roughness: 0.5,
        metalness: 0.08,
      }),
    );
    const goldAccentMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd9a834,
        roughness: 0.32,
        metalness: 0.72,
      }),
    );

    // Illuminated night cluster materials
    this.speedBacklightMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x101820,
        emissive: new THREE.Color(0x22c8e8),
        emissiveIntensity: 0.14,
        roughness: 0.45,
        metalness: 0.1,
      }),
    );
    this.rpmBacklightMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x181412,
        emissive: new THREE.Color(0xf59e0b),
        emissiveIntensity: 0.14,
        roughness: 0.45,
        metalness: 0.1,
      }),
    );
    this.dashAccentMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1a2630,
        emissive: new THREE.Color(0x38bdf8),
        emissiveIntensity: 0.12,
        roughness: 0.35,
        metalness: 0.25,
      }),
    );
    this.needleMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff3b2f,
        emissive: new THREE.Color(0xff4d2e),
        emissiveIntensity: 0.45,
        roughness: 0.3,
        metalness: 0.15,
      }),
    );
    this.tickMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        emissive: new THREE.Color(0x7dd3fc),
        emissiveIntensity: 0.25,
        roughness: 0.4,
        metalness: 0.1,
      }),
    );

    // 1. Dashboard & Recessed Instrument Cluster
    const { speedPivot, rpmPivot } = this.buildDashboard(
      leatherMat,
      darkTrimMat,
      brushedMetalMat,
    );
    this.speedNeedlePivot = speedPivot;
    this.rpmNeedlePivot = rpmPivot;

    // 2. Detailed Steering Wheel
    this.steeringWheelPivot = this.buildSteeringWheel(
      leatherMat,
      darkTrimMat,
      brushedMetalMat,
      ecuadorYellowMat,
      ecuadorBlueMat,
      ecuadorRedMat,
      goldAccentMat,
    );

    // 3. Windshield Frame (A-pillars) + Rearview Mirror + Physics Flag Charm
    this.charmPivot = this.buildWindshieldFrameAndMirror(
      pillarMat,
      darkTrimMat,
      mirrorGlassMat,
      ecuadorYellowMat,
      ecuadorBlueMat,
      ecuadorRedMat,
      goldAccentMat,
    );

    // 4. Animated Dual Windshield Wipers
    const { left, right } = this.buildWipers(darkTrimMat, wiperRubberMat);
    this.wiperLeft = left;
    this.wiperRight = right;

    // 5. Instanced Windshield Rain Droplets (1 draw call for all 28 droplets)
    const { mesh: rainMesh, material: rainMaterial } = this.buildRainDroplets();
    this.rainMesh = rainMesh;
    this.rainMaterial = rainMaterial;

    // Initialize needle rotations to idle positions
    this.speedNeedlePivot.rotation.z = this.speedNeedleAngle;
    this.rpmNeedlePivot.rotation.z = this.rpmNeedleAngle;
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }

  private nextRandom(): number {
    // Deterministic xorshift32 (zero allocations, reproducible tests)
    let x = this.rngState | 0;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.rngState = x;
    return ((x >>> 0) % 100000) / 100000;
  }

  private buildDashboard(
    leatherMat: THREE.MeshStandardMaterial,
    darkTrimMat: THREE.MeshStandardMaterial,
    brushedMetalMat: THREE.MeshStandardMaterial,
  ): { speedPivot: THREE.Group; rpmPivot: THREE.Group } {
    const dashGroup = new THREE.Group();
    dashGroup.name = 'dashboard';
    dashGroup.position.set(0, -0.42, -0.68);
    this.group.add(dashGroup);

    // Matte leather dashboard top deck
    const dashTopGeo = this.trackGeo(new THREE.BoxGeometry(1.56, 0.08, 0.34));
    const dashTop = new THREE.Mesh(dashTopGeo, leatherMat);
    dashTop.position.set(0, 0.0, 0.0);
    dashTop.rotation.x = 0.06;
    dashGroup.add(dashTop);

    // Lower dashboard fascia
    const dashLowerGeo = this.trackGeo(new THREE.BoxGeometry(1.54, 0.22, 0.24));
    const dashLower = new THREE.Mesh(dashLowerGeo, darkTrimMat);
    dashLower.position.set(0, -0.14, 0.04);
    dashGroup.add(dashLower);

    // Subtle illuminated trim strip running across the passenger dash
    const accentStripGeo = this.trackGeo(new THREE.BoxGeometry(0.68, 0.008, 0.012));
    const accentStrip = new THREE.Mesh(accentStripGeo, this.dashAccentMat);
    accentStrip.position.set(0.32, -0.02, 0.165);
    dashGroup.add(accentStrip);

    // Center console air vents (2 vents)
    const ventGeo = this.trackGeo(new THREE.BoxGeometry(0.11, 0.042, 0.015));
    const ventFrameGeo = this.trackGeo(new THREE.BoxGeometry(0.125, 0.052, 0.01));
    for (let i = 0; i < 2; i++) {
      const vx = 0.14 + i * 0.15;
      const frame = new THREE.Mesh(ventFrameGeo, brushedMetalMat);
      frame.position.set(vx, -0.06, 0.162);
      dashGroup.add(frame);

      const vent = new THREE.Mesh(ventGeo, darkTrimMat);
      vent.position.set(vx, -0.06, 0.166);
      dashGroup.add(vent);
    }

    // Recessed Instrument Binnacle (driver side, aligned with steering wheel x = -0.22)
    const clusterGroup = new THREE.Group();
    clusterGroup.name = 'instrumentCluster';
    clusterGroup.position.set(-0.22, 0.07, 0.05);
    dashGroup.add(clusterGroup);

    // Curved binnacle hood visor
    const hoodGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.165, 0.175, 0.15, 16, 1, true, -Math.PI * 0.48, Math.PI * 0.96),
    );
    const hood = new THREE.Mesh(hoodGeo, leatherMat);
    hood.rotation.z = Math.PI * 0.5;
    hood.rotation.y = Math.PI * 0.5;
    hood.scale.set(1, 1.55, 0.62);
    hood.position.set(0, -0.01, 0.01);
    clusterGroup.add(hood);

    // Recessed cluster backing plate
    const backplateGeo = this.trackGeo(new THREE.BoxGeometry(0.32, 0.13, 0.02));
    const backplate = new THREE.Mesh(backplateGeo, darkTrimMat);
    backplate.position.set(0, 0.0, -0.035);
    backplate.rotation.x = -0.14;
    clusterGroup.add(backplate);

    // Left Gauge: Speedometer (0..140 km/h)
    const speedPivot = this.buildDialGauge(
      clusterGroup,
      -0.074,
      0.004,
      -0.022,
      0.052,
      this.speedBacklightMat,
      brushedMetalMat,
      darkTrimMat,
      9,
    );

    // Right Gauge: RPM Tachometer (1..4 gear driven)
    const rpmPivot = this.buildDialGauge(
      clusterGroup,
      0.074,
      0.004,
      -0.022,
      0.052,
      this.rpmBacklightMat,
      brushedMetalMat,
      darkTrimMat,
      8,
    );

    // Center mini digital gear/odometer readout bar
    const miniDisplayGeo = this.trackGeo(new THREE.PlaneGeometry(0.034, 0.022));
    const miniDisplay = new THREE.Mesh(miniDisplayGeo, this.dashAccentMat);
    miniDisplay.position.set(0, -0.012, -0.021);
    miniDisplay.rotation.x = -0.14;
    clusterGroup.add(miniDisplay);

    return { speedPivot, rpmPivot };
  }

  private buildDialGauge(
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    radius: number,
    backlightMat: THREE.MeshStandardMaterial,
    bezelMat: THREE.MeshStandardMaterial,
    hubMat: THREE.MeshStandardMaterial,
    tickCount: number,
  ): THREE.Group {
    const dialGroup = new THREE.Group();
    dialGroup.position.set(x, y, z);
    dialGroup.rotation.x = -0.14;
    parent.add(dialGroup);

    // Backlit dial face
    const faceGeo = this.trackGeo(new THREE.CircleGeometry(radius, 24));
    const face = new THREE.Mesh(faceGeo, backlightMat);
    dialGroup.add(face);

    // Metallic gauge bezel ring
    const bezelGeo = this.trackGeo(new THREE.TorusGeometry(radius, 0.0045, 8, 24));
    const bezel = new THREE.Mesh(bezelGeo, bezelMat);
    bezel.position.z = 0.002;
    dialGroup.add(bezel);

    // Radial tick marks around the sweep arc
    const tickGeo = this.trackGeo(new THREE.BoxGeometry(0.0028, 0.009, 0.002));
    for (let i = 0; i < tickCount; i++) {
      const t = i / (tickCount - 1);
      const angle = NEEDLE_MIN_ANGLE + t * (NEEDLE_MAX_ANGLE - NEEDLE_MIN_ANGLE);
      const tick = new THREE.Mesh(tickGeo, this.tickMat);
      const r = radius * 0.78;
      // Needle points along +Y when angle = 0; rotated by Z = angle
      tick.position.set(-Math.sin(angle) * r, Math.cos(angle) * r, 0.002);
      tick.rotation.z = angle;
      dialGroup.add(tick);
    }

    // Live 3D needle pivot
    const needlePivot = new THREE.Group();
    needlePivot.position.set(0, 0, 0.005);
    dialGroup.add(needlePivot);

    const needleGeo = this.trackGeo(new THREE.BoxGeometry(0.0036, radius * 0.82, 0.0025));
    const needle = new THREE.Mesh(needleGeo, this.needleMat);
    needle.position.set(0, radius * 0.34, 0);
    needlePivot.add(needle);

    // Center needle cap
    const capGeo = this.trackGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.005, 12));
    const cap = new THREE.Mesh(capGeo, hubMat);
    cap.rotation.x = Math.PI * 0.5;
    cap.position.z = 0.002;
    needlePivot.add(cap);

    return needlePivot;
  }

  private buildSteeringWheel(
    leatherMat: THREE.MeshStandardMaterial,
    darkTrimMat: THREE.MeshStandardMaterial,
    brushedMetalMat: THREE.MeshStandardMaterial,
    yellowMat: THREE.MeshStandardMaterial,
    blueMat: THREE.MeshStandardMaterial,
    redMat: THREE.MeshStandardMaterial,
    goldMat: THREE.MeshStandardMaterial,
  ): THREE.Group {
    const mount = new THREE.Group();
    mount.name = 'steeringWheelMount';
    mount.position.set(-0.22, -0.34, -0.52);
    mount.rotation.x = -0.22; // angled ergonomics toward driver
    this.group.add(mount);

    // Steering column shroud connecting into the dashboard
    const columnGeo = this.trackGeo(new THREE.CylinderGeometry(0.036, 0.044, 0.16, 12));
    const column = new THREE.Mesh(columnGeo, darkTrimMat);
    column.rotation.x = Math.PI * 0.5;
    column.position.set(0, 0, -0.09);
    mount.add(column);

    // Rotating wheel pivot
    const wheelPivot = new THREE.Group();
    wheelPivot.name = 'steeringWheel';
    mount.add(wheelPivot);

    // Outer leather rim
    const rimGeo = this.trackGeo(new THREE.TorusGeometry(0.165, 0.0165, 12, 32));
    const rim = new THREE.Mesh(rimGeo, leatherMat);
    wheelPivot.add(rim);

    // Subtle top-center alignment stripe (Ecuador gold)
    const topMarkerGeo = this.trackGeo(new THREE.TorusGeometry(0.165, 0.0172, 8, 8, 0.12));
    const topMarker = new THREE.Mesh(topMarkerGeo, goldMat);
    topMarker.rotation.z = Math.PI * 0.5 - 0.06;
    wheelPivot.add(topMarker);

    // 3 Spokes: left, right, and bottom
    const sideSpokeGeo = this.trackGeo(new THREE.BoxGeometry(0.115, 0.024, 0.016));
    const sideTrimGeo = this.trackGeo(new THREE.BoxGeometry(0.085, 0.011, 0.018));

    const leftSpoke = new THREE.Mesh(sideSpokeGeo, darkTrimMat);
    leftSpoke.position.set(-0.095, -0.012, -0.005);
    leftSpoke.rotation.z = 0.12;
    wheelPivot.add(leftSpoke);

    const leftTrim = new THREE.Mesh(sideTrimGeo, brushedMetalMat);
    leftTrim.position.set(-0.092, -0.012, -0.003);
    leftTrim.rotation.z = 0.12;
    wheelPivot.add(leftTrim);

    const rightSpoke = new THREE.Mesh(sideSpokeGeo, darkTrimMat);
    rightSpoke.position.set(0.095, -0.012, -0.005);
    rightSpoke.rotation.z = -0.12;
    wheelPivot.add(rightSpoke);

    const rightTrim = new THREE.Mesh(sideTrimGeo, brushedMetalMat);
    rightTrim.position.set(0.092, -0.012, -0.003);
    rightTrim.rotation.z = -0.12;
    wheelPivot.add(rightTrim);

    const bottomSpokeGeo = this.trackGeo(new THREE.BoxGeometry(0.032, 0.115, 0.016));
    const bottomSpoke = new THREE.Mesh(bottomSpokeGeo, darkTrimMat);
    bottomSpoke.position.set(0, -0.096, -0.005);
    wheelPivot.add(bottomSpoke);

    const bottomTrimGeo = this.trackGeo(new THREE.BoxGeometry(0.014, 0.082, 0.018));
    const bottomTrim = new THREE.Mesh(bottomTrimGeo, brushedMetalMat);
    bottomTrim.position.set(0, -0.098, -0.003);
    wheelPivot.add(bottomTrim);

    // Central horn hub
    const hubGeo = this.trackGeo(new THREE.CylinderGeometry(0.052, 0.058, 0.026, 20));
    const hub = new THREE.Mesh(hubGeo, leatherMat);
    hub.rotation.x = Math.PI * 0.5;
    hub.position.z = 0.002;
    wheelPivot.add(hub);

    // Brushed bezel around center emblem
    const emblemRingGeo = this.trackGeo(new THREE.TorusGeometry(0.026, 0.0032, 8, 20));
    const emblemRing = new THREE.Mesh(emblemRingGeo, brushedMetalMat);
    emblemRing.position.z = 0.016;
    wheelPivot.add(emblemRing);

    // Tricolor Ecuadorian center emblem (2:1:1 yellow / blue / red horizontal bands)
    const emblemGroup = new THREE.Group();
    emblemGroup.position.z = 0.0165;
    wheelPivot.add(emblemGroup);

    const yellowBandGeo = this.trackGeo(new THREE.BoxGeometry(0.036, 0.016, 0.003));
    const yellowBand = new THREE.Mesh(yellowBandGeo, yellowMat);
    yellowBand.position.y = 0.008;
    emblemGroup.add(yellowBand);

    const blueBandGeo = this.trackGeo(new THREE.BoxGeometry(0.036, 0.008, 0.003));
    const blueBand = new THREE.Mesh(blueBandGeo, blueMat);
    blueBand.position.y = -0.004;
    emblemGroup.add(blueBand);

    const redBandGeo = this.trackGeo(new THREE.BoxGeometry(0.036, 0.008, 0.003));
    const redBand = new THREE.Mesh(redBandGeo, redMat);
    redBand.position.y = -0.012;
    emblemGroup.add(redBand);

    const crestGeo = this.trackGeo(new THREE.CircleGeometry(0.0048, 10));
    const crest = new THREE.Mesh(crestGeo, goldMat);
    crest.position.set(0, 0.001, 0.0022);
    emblemGroup.add(crest);

    return wheelPivot;
  }

  private buildWindshieldFrameAndMirror(
    pillarMat: THREE.MeshStandardMaterial,
    darkTrimMat: THREE.MeshStandardMaterial,
    mirrorGlassMat: THREE.MeshStandardMaterial,
    yellowMat: THREE.MeshStandardMaterial,
    blueMat: THREE.MeshStandardMaterial,
    redMat: THREE.MeshStandardMaterial,
    goldMat: THREE.MeshStandardMaterial,
  ): THREE.Group {
    const frameGroup = new THREE.Group();
    frameGroup.name = 'windshieldFrame';
    this.group.add(frameGroup);

    // Left and right A-pillars framing outer edges cleanly without obstructing view
    const pillarGeo = this.trackGeo(new THREE.BoxGeometry(0.075, 0.96, 0.095));

    const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
    leftPillar.position.set(-0.74, 0.02, -0.59);
    leftPillar.rotation.z = -0.14;
    leftPillar.rotation.x = 0.16;
    frameGroup.add(leftPillar);

    const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
    rightPillar.position.set(0.74, 0.02, -0.59);
    rightPillar.rotation.z = 0.14;
    rightPillar.rotation.x = 0.16;
    frameGroup.add(rightPillar);

    // Top roof header bar
    const headerGeo = this.trackGeo(new THREE.BoxGeometry(1.52, 0.075, 0.12));
    const header = new THREE.Mesh(headerGeo, pillarMat);
    header.position.set(0, 0.455, -0.54);
    frameGroup.add(header);

    // Rearview Mirror assembly at top-center (y ≈ +0.34, z ≈ -0.58)
    const mirrorGroup = new THREE.Group();
    mirrorGroup.name = 'rearviewMirror';
    mirrorGroup.position.set(0, 0.34, -0.58);
    frameGroup.add(mirrorGroup);

    // Mirror mounting stalk up to header
    const stalkGeo = this.trackGeo(new THREE.CylinderGeometry(0.008, 0.011, 0.11, 8));
    const stalk = new THREE.Mesh(stalkGeo, darkTrimMat);
    stalk.position.set(0, 0.06, -0.01);
    stalk.rotation.x = -0.25;
    mirrorGroup.add(stalk);

    // Mirror housing
    const housingGeo = this.trackGeo(new THREE.BoxGeometry(0.21, 0.056, 0.024));
    const housing = new THREE.Mesh(housingGeo, darkTrimMat);
    mirrorGroup.add(housing);

    // Reflective glass face pointing back toward driver
    const glassGeo = this.trackGeo(new THREE.PlaneGeometry(0.194, 0.044));
    const glass = new THREE.Mesh(glassGeo, mirrorGlassMat);
    glass.position.z = 0.0128;
    mirrorGroup.add(glass);

    // Physics-swinging Ecuadorian tricolor flag charm hanging below the mirror
    const charmPivot = new THREE.Group();
    charmPivot.name = 'charmPivot';
    charmPivot.position.set(0, -0.028, 0.002);
    mirrorGroup.add(charmPivot);

    // Hanging cord
    const cordGeo = this.trackGeo(new THREE.CylinderGeometry(0.0018, 0.0018, 0.048, 6));
    const cord = new THREE.Mesh(cordGeo, goldMat);
    cord.position.y = -0.024;
    charmPivot.add(cord);

    // Top crossbar for mini flag pennant
    const barGeo = this.trackGeo(new THREE.CylinderGeometry(0.0022, 0.0022, 0.056, 6));
    const bar = new THREE.Mesh(barGeo, goldMat);
    bar.rotation.z = Math.PI * 0.5;
    bar.position.y = -0.049;
    charmPivot.add(bar);

    // Ecuadorian tricolor flag charm (yellow 50%, blue 25%, red 25%)
    const flagW = 0.052;
    const flagD = 0.004;

    const yellowGeo = this.trackGeo(new THREE.BoxGeometry(flagW, 0.018, flagD));
    const yellowMesh = new THREE.Mesh(yellowGeo, yellowMat);
    yellowMesh.position.y = -0.059;
    charmPivot.add(yellowMesh);

    const blueGeo = this.trackGeo(new THREE.BoxGeometry(flagW, 0.009, flagD));
    const blueMesh = new THREE.Mesh(blueGeo, blueMat);
    blueMesh.position.y = -0.0725;
    charmPivot.add(blueMesh);

    const redGeo = this.trackGeo(new THREE.BoxGeometry(flagW, 0.009, flagD));
    const redMesh = new THREE.Mesh(redGeo, redMat);
    redMesh.position.y = -0.0815;
    charmPivot.add(redMesh);

    // Tiny gold coat-of-arms dot on front & back
    const charmCrestGeo = this.trackGeo(new THREE.CylinderGeometry(0.0055, 0.0055, 0.005, 10));
    const charmCrest = new THREE.Mesh(charmCrestGeo, goldMat);
    charmCrest.rotation.x = Math.PI * 0.5;
    charmCrest.position.set(0, -0.068, 0);
    charmPivot.add(charmCrest);

    // Small gold tassel at bottom
    const tasselGeo = this.trackGeo(new THREE.ConeGeometry(0.0055, 0.014, 8));
    const tassel = new THREE.Mesh(tasselGeo, goldMat);
    tassel.position.y = -0.093;
    charmPivot.add(tassel);

    return charmPivot;
  }

  private buildWipers(
    armMat: THREE.MeshStandardMaterial,
    rubberMat: THREE.MeshStandardMaterial,
  ): { left: THREE.Group; right: THREE.Group } {
    const wiperLeft = this.createSingleWiper('wiperLeft', WIPER_LEFT_PIVOT_X, armMat, rubberMat);
    const wiperRight = this.createSingleWiper('wiperRight', WIPER_RIGHT_PIVOT_X, armMat, rubberMat);
    this.group.add(wiperLeft);
    this.group.add(wiperRight);
    return { left: wiperLeft, right: wiperRight };
  }

  private createSingleWiper(
    name: string,
    pivotX: number,
    armMat: THREE.MeshStandardMaterial,
    rubberMat: THREE.MeshStandardMaterial,
  ): THREE.Group {
    const pivot = new THREE.Group();
    pivot.name = name;
    pivot.position.set(pivotX, WIPER_PIVOT_Y, WINDSHIELD_Z - 0.008);

    // Base pivot hub
    const hubGeo = this.trackGeo(new THREE.CylinderGeometry(0.012, 0.014, 0.016, 8));
    const hub = new THREE.Mesh(hubGeo, armMat);
    hub.rotation.x = Math.PI * 0.5;
    pivot.add(hub);

    // Wiper arm extending right (+X) when parked horizontally at angle = 0
    const armGeo = this.trackGeo(new THREE.BoxGeometry(0.32, 0.009, 0.008));
    const arm = new THREE.Mesh(armGeo, armMat);
    arm.position.set(0.16, 0.004, 0.003);
    pivot.add(arm);

    // Rubber wiper blade spanning outer portion of the arm
    const bladeGeo = this.trackGeo(new THREE.BoxGeometry(0.34, 0.007, 0.011));
    const blade = new THREE.Mesh(bladeGeo, rubberMat);
    blade.position.set(0.25, 0.006, 0.006);
    pivot.add(blade);

    return pivot;
  }

  private buildRainDroplets(): {
    mesh: THREE.InstancedMesh;
    material: THREE.MeshStandardMaterial;
  } {
    const dropGeo = this.trackGeo(new THREE.SphereGeometry(0.0065, 8, 6));
    const dropMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd8eefc,
        emissive: new THREE.Color(0x60a5fa),
        emissiveIntensity: 0.16,
        roughness: 0.08,
        metalness: 0.18,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      }),
    );

    const instanced = new THREE.InstancedMesh(dropGeo, dropMat, DROPLET_COUNT);
    instanced.name = 'rainDroplets';
    instanced.visible = false;
    instanced.frustumCulled = false;

    for (let i = 0; i < DROPLET_COUNT; i++) {
      const scaleX = 0.72 + this.nextRandom() * 0.58;
      const scaleY = scaleX * (1.25 + this.nextRandom() * 0.45);
      const x = -0.58 + this.nextRandom() * 1.16;
      const y = -0.26 + this.nextRandom() * 0.6;

      _dropMatrix.makeScale(scaleX, scaleY, 0.25);
      _dropMatrix.setPosition(x, y, WINDSHIELD_Z);
      instanced.setMatrixAt(i, _dropMatrix);

      this.droplets.push({
        x,
        y,
        fallSpeed: 0.11 + this.nextRandom() * 0.14,
        scaleX,
        scaleY,
        respawnTimer: 0,
        active: true,
      });
    }
    instanced.instanceMatrix.needsUpdate = true;
    this.group.add(instanced);

    return { mesh: instanced, material: dropMat };
  }

  private isWipedByPivot(
    dropX: number,
    dropY: number,
    pivotX: number,
    minAngle: number,
    maxAngle: number,
  ): boolean {
    const dx = dropX - pivotX;
    const dy = dropY - WIPER_PIVOT_Y;
    const distSq = dx * dx + dy * dy;
    if (distSq < 0.006 || distSq > WIPER_BLADE_RADIUS * WIPER_BLADE_RADIUS) {
      return false;
    }
    const angle = Math.atan2(dy, dx);
    return angle >= minAngle - 0.08 && angle <= maxAngle + 0.08;
  }

  /**
   * Advances cockpit gauges, steering wheel, charm pendulum physics,
   * windshield wipers, and pooled rain droplets. Zero per-frame allocations.
   */
  update(dt: number, elapsed: number, input: CockpitUpdateInput): void {
    if (this.disposed) {
      return;
    }

    this.group.visible = input.visible;
    if (!input.visible) {
      return;
    }
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    const safeElapsed = Number.isFinite(elapsed) ? elapsed : 0;

    const speedMps = Number.isFinite(input.speedMps) ? input.speedMps : 0;
    const speedKmh = clamp(Math.abs(speedMps) * 3.6, 0, MAX_SPEED_KMH);
    const steer = clamp(Number.isFinite(input.steerInput) ? input.steerInput : 0, -1, 1);
    const night = clamp(Number.isFinite(input.nightFactor) ? input.nightFactor : 0, 0, 1);
    const gearIndex = clamp(Math.round(Number.isFinite(input.gear) ? input.gear : 1) - 1, 0, 3);

    // 1. Night backlight glow (cyan speedometer, amber tachometer, glowing needles)
    this.speedBacklightMat.emissiveIntensity = 0.12 + night * 0.95;
    this.rpmBacklightMat.emissiveIntensity = 0.12 + night * 0.92;
    this.dashAccentMat.emissiveIntensity = 0.1 + night * 0.85;
    this.needleMat.emissiveIntensity = 0.35 + night * 1.15;
    this.tickMat.emissiveIntensity = 0.18 + night * 0.88;

    // 2. Live 3D Speedometer Needle (0..140 km/h)
    const speedNorm = speedKmh / MAX_SPEED_KMH;
    const targetSpeedAngle = NEEDLE_MIN_ANGLE + speedNorm * (NEEDLE_MAX_ANGLE - NEEDLE_MIN_ANGLE);
    this.speedNeedleAngle =
      safeDt > 0 ? damp(this.speedNeedleAngle, targetSpeedAngle, 10.5, safeDt) : targetSpeedAngle;
    this.speedNeedlePivot.rotation.z = this.speedNeedleAngle;

    // 3. Live 3D RPM Tachometer Needle (driven by speed + gear 1..4)
    const gearTop = GEAR_TOP_KMH[gearIndex];
    const prevTop = gearIndex > 0 ? GEAR_TOP_KMH[gearIndex - 1] * 0.45 : 0;
    const gearSpan = Math.max(10, gearTop - prevTop);
    const rawRpm =
      speedKmh < 1.0
        ? 0.11 + Math.sin(safeElapsed * 14.0) * 0.012
        : 0.16 + clamp((speedKmh - prevTop) / gearSpan, 0, 1) * 0.78;
    const rpmNorm = clamp(rawRpm, 0.08, 0.98);
    const targetRpmAngle = NEEDLE_MIN_ANGLE + rpmNorm * (NEEDLE_MAX_ANGLE - NEEDLE_MIN_ANGLE);
    this.rpmNeedleAngle =
      safeDt > 0 ? damp(this.rpmNeedleAngle, targetRpmAngle, 12.0, safeDt) : targetRpmAngle;
    this.rpmNeedlePivot.rotation.z = this.rpmNeedleAngle;

    // 4. Steering Wheel rotation
    const targetSteerAngle = steer * MAX_STEER_WHEEL_RAD;
    this.steerAngle =
      safeDt > 0 ? damp(this.steerAngle, targetSteerAngle, 13.0, safeDt) : targetSteerAngle;
    this.steeringWheelPivot.rotation.z = this.steerAngle;

    // 5. Physics-swinging Ecuadorian tricolor flag charm (damped harmonic pendulum)
    if (safeDt > 0) {
      const speedFactor = clamp(speedKmh / 45, 0.35, 1.35);
      // Lateral inertia pushes the charm opposite/outward during steering
      const roadMicroSway = speedKmh > 2 ? Math.sin(safeElapsed * 5.2) * 0.03 * speedFactor : 0;
      const lateralDrive = -steer * 0.58 * speedFactor + roadMicroSway;
      const springK = 22.0;
      const dampingC = 4.2;
      const angAccel = springK * (lateralDrive - this.charmAngle) - dampingC * this.charmAngularVel;
      this.charmAngularVel += angAccel * safeDt;
      this.charmAngle = clamp(this.charmAngle + this.charmAngularVel * safeDt, -0.78, 0.78);

      // Longitudinal pitch swings forward toward windshield when braking
      const pitchDrive = input.braking ? -0.44 * speedFactor : clamp(speedKmh / 240, 0, 0.14);
      const pitchAccel = 20.0 * (pitchDrive - this.charmPitch) - 4.8 * this.charmPitchVel;
      this.charmPitchVel += pitchAccel * safeDt;
      this.charmPitch = clamp(this.charmPitch + this.charmPitchVel * safeDt, -0.62, 0.45);
    }
    this.charmPivot.rotation.z = this.charmAngle;
    this.charmPivot.rotation.x = this.charmPitch;

    // 6. Animated Dual Windshield Wipers
    this.prevWiperAngle = this.wiperAngle;
    if (input.raining) {
      if (safeDt > 0) {
        this.wiperPhase += safeDt * WIPER_CYCLE_SPEED;
      }
      const sweepNorm = 0.5 - 0.5 * Math.cos(this.wiperPhase);
      this.wiperAngle = sweepNorm * WIPER_MAX_SWEEP_RAD;
    } else {
      // Park smoothly back at the bottom of the windshield
      if (safeDt > 0) {
        this.wiperAngle = damp(this.wiperAngle, 0, 7.5, safeDt);
        if (this.wiperAngle < 0.002) {
          this.wiperAngle = 0;
          this.wiperPhase = 0;
        }
      } else {
        this.wiperAngle = 0;
        this.wiperPhase = 0;
      }
    }
    this.wiperLeft.rotation.z = this.wiperAngle;
    this.wiperRight.rotation.z = this.wiperAngle;

    // 7. Instanced Windshield Rain Droplets
    const targetRainBlend = input.raining ? 1 : 0;
    this.rainBlend =
      safeDt > 0 ? damp(this.rainBlend, targetRainBlend, 5.0, safeDt) : targetRainBlend;

    const showRain = this.rainBlend > 0.02;
    this.rainMesh.visible = showRain;

    if (showRain) {
      const minSweep = Math.min(this.prevWiperAngle, this.wiperAngle);
      const maxSweep = Math.max(this.prevWiperAngle, this.wiperAngle);
      const wiperMoving = Math.abs(this.wiperAngle - this.prevWiperAngle) > 0.001;
      const windSlideBoost = 1 + clamp(speedKmh / 90, 0, 1.1);
      const nightDropletGlow = 0.14 + night * 0.36;

      this.rainMaterial.opacity = 0.62 * this.rainBlend;
      this.rainMaterial.emissiveIntensity = nightDropletGlow;

      for (let i = 0; i < this.droplets.length; i++) {
        const slot = this.droplets[i];

        if (!slot.active) {
          slot.respawnTimer -= safeDt;
          if (slot.respawnTimer <= 0 && input.raining) {
            slot.active = true;
            slot.x = -0.58 + this.nextRandom() * 1.16;
            slot.y = -0.05 + this.nextRandom() * 0.4;
            slot.fallSpeed = 0.11 + this.nextRandom() * 0.14;
          } else {
            _dropMatrix.makeScale(0, 0, 0);
            this.rainMesh.setMatrixAt(i, _dropMatrix);
            continue;
          }
        }

        // Slide downward along windshield plane
        slot.y -= slot.fallSpeed * windSlideBoost * safeDt;
        slot.x += steer * 0.045 * safeDt;

        // Check wiper sweep clearing
        if (
          wiperMoving &&
          (this.isWipedByPivot(slot.x, slot.y, WIPER_LEFT_PIVOT_X, minSweep, maxSweep) ||
            this.isWipedByPivot(slot.x, slot.y, WIPER_RIGHT_PIVOT_X, minSweep, maxSweep))
        ) {
          slot.active = false;
          slot.respawnTimer = 0.25 + this.nextRandom() * 0.75;
          _dropMatrix.makeScale(0, 0, 0);
          this.rainMesh.setMatrixAt(i, _dropMatrix);
          continue;
        }

        // Wrap back to upper windshield when reaching the cowl
        if (slot.y < -0.31 || slot.x < -0.64 || slot.x > 0.64) {
          slot.x = -0.58 + this.nextRandom() * 1.16;
          slot.y = 0.34 + this.nextRandom() * 0.04;
        }

        _dropMatrix.makeScale(slot.scaleX, slot.scaleY, 0.25);
        _dropMatrix.setPosition(slot.x, slot.y, WINDSHIELD_Z);
        this.rainMesh.setMatrixAt(i, _dropMatrix);
      }

      this.rainMesh.instanceMatrix.needsUpdate = true;
    }
  }

  getWiperAngle(): number {
    return this.wiperAngle;
  }

  getCharmAngle(): number {
    return this.charmAngle;
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;

    for (let i = 0; i < this.geometries.length; i++) {
      this.geometries[i].dispose();
    }
    this.geometries.length = 0;

    for (let i = 0; i < this.materials.length; i++) {
      this.materials[i].dispose();
    }
    this.materials.length = 0;

    this.rainMesh.dispose();
    this.group.clear();
  }
}
