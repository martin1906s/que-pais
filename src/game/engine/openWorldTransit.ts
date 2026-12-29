import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { batchStaticMeshes, markDynamic } from './staticBatch';

const TRANSIT_GLB_URL = new URL('../../../assets/models/pack_transit_quito.glb', import.meta.url).href;

export interface MetroStation {
  id: string;
  name: string;
  x: number;
  z: number;
  colorHex: number;
  accentHex: number;
}

export const METRO_TUNNEL_DEPTH = -14.0;

export const METRO_STATIONS: readonly MetroStation[] = [
  { id: 'quitumbe', name: 'Metro Quitumbe · Sur', x: 84, z: 256, colorHex: 0xf1f5f9, accentHex: 0xdc2626 },
  { id: 'el_recreo', name: 'Metro El Recreo · Sur', x: 116, z: 142, colorHex: 0xe2e8f0, accentHex: 0x1d4ed8 },
  { id: 'san_francisco', name: 'Metro San Francisco · Centro', x: -34, z: 18, colorHex: 0xfacc15, accentHex: 0xb45309 },
  { id: 'la_carolina', name: 'Metro La Carolina · Parque', x: -72, z: -140, colorHex: 0x14b8a6, accentHex: 0x0f766e },
  { id: 'el_labrador', name: 'Metro El Labrador · Norte', x: -108, z: -225, colorHex: 0xf8fafc, accentHex: 0x0284c7 },
];

export interface TollBooth {
  id: string;
  name: string;
  x: number;
  z: number;
  yaw: number;
  arm: THREE.Group;
  lampMat: THREE.MeshBasicMaterial;
  state: 'closed' | 'open' | 'broken';
  timer: number;
}

export interface TransitPrompt {
  id: string;
  label: string;
  kind: 'metro' | 'metro_enter' | 'metro_exit' | 'trole' | 'toll' | 'parade';
}

// Real Quito North-South Trolebús Route STRICTLY following the actual asphalt WORLD_ROADS polyline!
const TROLE_ROUTE: [number, number][] = [
  [100, 260],
  [100, 60],
  [0, 36],
  [-90, 36],
  [-90, 6],
  [-90, -164],
  [-90, -204],
  [-90, -164],
  [-90, 6],
  [-90, 36],
  [0, 36],
  [100, 60],
  [100, 260],
];

// All Trolebús stops placed strictly ON THE SIDEWALK (~9m off road center, NEVER in the street!)
export const TROLE_STOPS: ReadonlyArray<{ name: string; x: number; z: number }> = [
  { name: 'Parada Trole El Recreo', x: 110, z: 210 },
  { name: 'Parada Trole Santo Domingo', x: 110, z: 95 },
  { name: 'Parada Trole Centro', x: -100, z: 14 },
  { name: 'Parada Trole El Ejido', x: -100, z: -90 },
  { name: 'Parada Trole La Y · Labrador', x: -100, z: -188 },
];

const PARADE_ROUTE: [number, number][] = [
  [-60, 22],
  [55, 22],
  [55, -20],
  [-60, -20],
  [-60, 22],
];

const angleTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * High-detail, 100% Ecuadorian public transit & street life systems:
 * 1. Metro de Quito Línea 1 (5 real color-coded subterranean stations + continuous tunnel + 6-car CAF Inneo MQ117 train)
 * 2. Articulated Trolebús de Quito (2-body bus with flexible bellows, pantographs & visible interior)
 * 3. Panamericana Toll Booths (pay $1 to raise barrier OR smash through at speed -> Chapa +1 star!)
 * 4. Banda de Pueblo Parade (6 animated marching musicians & tricolor banner)
 */
export class OpenWorldTransit {
  readonly group = new THREE.Group();

  // Metro de Quito subterranean Línea 1 stations + 6-car CAF Inneo MQ117 train
  private metroStationGroups: THREE.Group[] = [];
  private metroTrain: THREE.Group;
  private metroDoors: Array<{ mesh: THREE.Mesh; baseZ: number; dir: 1 | -1 }> = [];
  private metroSeg = 0;
  private metroDir: 1 | -1 = 1;
  private metroT = 0;
  private metroDwell = 0;
  public metroX = METRO_STATIONS[1].x;
  public metroY = METRO_TUNNEL_DEPTH;
  public metroZ = METRO_STATIONS[1].z;
  public metroYaw = 0;
  public metroStationIdx = 1;

  // Articulated Trolebús (front + rear articulated bodies)
  private troleFront: THREE.Group;
  private troleRear: THREE.Group;
  private troleSeg = 0;
  private troleT = 0;
  private troleDwell = 0;
  public troleX = 100;
  public troleY = 0;
  public troleZ = 260;
  public troleYaw = 0;
  private troleRearYaw = 0;
  public metroCurrentStationName = METRO_STATIONS[2].name;

  // Panamericana Toll Booths
  readonly tolls: TollBooth[] = [];

  // Banda de Pueblo Parade (6 marching musicians)
  private paradeGroup: THREE.Group;
  private paradeMembers: THREE.Group[] = [];
  private paradeSeg = 0;
  private paradeT = 0;
  public paradeX = -60;
  public paradeY = 0;
  public paradeZ = 22;
  private paradeCooldown = 0;

  private groundY: (x: number, z: number) => number;

  constructor(groundY: (x: number, z: number) => number) {
    this.groundY = groundY;
    this.group.name = 'OpenWorldTransit';

    // 1) Build Metro de Quito surface portals + subterranean chambers + continuous tunnel + 6-car CAF Inneo MQ117 train
    for (let i = 0; i < METRO_STATIONS.length; i++) {
      const sg = this.buildMetroStation(METRO_STATIONS[i], i);
      batchStaticMeshes(sg);
      this.metroStationGroups.push(sg);
      this.group.add(sg);
    }
    const tunnel = this.buildSubterraneanTunnel();
    batchStaticMeshes(tunnel);
    this.group.add(tunnel);
    this.metroTrain = this.buildMetroTrain();
    // Las puertas se deslizan: quedan sueltas; el resto del tren viaja como pocas mallas.
    for (const door of this.metroDoors) markDynamic(door.mesh);
    batchStaticMeshes(this.metroTrain);
    const startTrack = this.getStationTrackPos(this.metroStationIdx);
    this.metroX = startTrack.x;
    this.metroY = startTrack.y;
    this.metroZ = startTrack.z;
    this.metroYaw = this.getStationTrackYaw(this.metroStationIdx);
    this.metroTrain.position.set(this.metroX, this.metroY, this.metroZ);
    this.metroTrain.rotation.y = this.metroYaw;
    this.group.add(this.metroTrain);

    // 2) Build Articulated Trolebús with transparent interior + real Quito North-South corridor stops
    const { front, rear } = this.buildArticulatedTrole();
    this.troleFront = front;
    this.troleRear = rear;
    this.group.add(front, rear);
    for (const stop of TROLE_STOPS) {
      this.group.add(this.buildTroleStop(stop.x, stop.z));
    }

    // 3) Build Panamericana Toll Booths with animated breakable barriers
    for (const [id, name, tx, tz, yaw] of [
      ['toll_sur', 'Peaje Panamericana Sur', 110, 380, 0],
      ['toll_costa', 'Peaje Vía a Guayaquil', -420, 740, -Math.PI / 2],
      ['toll_cuenca', 'Peaje Vía a Cuenca', -240, 1220, Math.PI / 2],
    ] as const) {
      this.buildTollBooth(id, name, tx, tz, yaw);
    }

    // 4) Build Banda de Pueblo Parade
    this.paradeGroup = this.buildParade();
    this.group.add(this.paradeGroup);

    // 5) Upgrade Metro de Quito, Stations & Articulated Trolebús with Spline 3D GLB models
    if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
      void this.upgradeWithSplineModels();
    }
  }

  /**
   * Loads pack_transit_quito.glb (authored in Spline 3D with transparent windows & full interiors),
   * applies realistic PBR materials by mesh name, and swaps in the HD Metro, Station & Trolebús.
   */
  private async upgradeWithSplineModels(): Promise<void> {
    try {
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.loadAsync(TRANSIT_GLB_URL);
      const root = gltf.scene;

      // Preserve the exact baked PBR materials inside pack_transit_quito.glb!
      const styleSplineTree = (obj: THREE.Object3D): void => {
        obj.traverse((child) => {
          const m = child as THREE.Mesh;
          if (!m.isMesh) return;
          const mat = m.material as THREE.MeshStandardMaterial | undefined;
          if (mat && mat.transparent) {
            mat.depthWrite = false;
          }
        });
      };

      const normalizeAsset = (src: THREE.Object3D, targetLength: number, rotY: number): THREE.Group => {
        const clone = src.clone(true);
        clone.position.set(0, 0, 0);
        clone.rotation.set(0, 0, 0);
        clone.scale.set(1, 1, 1);
        clone.updateMatrixWorld(true);
        styleSplineTree(clone);
        const box = new THREE.Box3().setFromObject(clone);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const maxSpan = Math.max(size.x, size.z, 1);
        const s = targetLength / maxSpan;
        clone.position.set(-center.x * s, -box.min.y * s, -center.z * s);
        clone.scale.setScalar(s);
        const holder = new THREE.Group();
        holder.add(clone);
        holder.rotation.y = rotY;
        return holder;
      };

      // Keep the custom 6-car subterranean CAF Inneo MQ117 train & color-coded underground stations intact,
      // and upgrade the Articulated Trolebús with the Spline 3D GLB model when available.
      const troleSrc = root.getObjectByName('TrolebusQuito_Articulado');
      if (troleSrc) {
        this.troleFront.clear();
        this.troleRear.clear();
        this.troleFront.add(normalizeAsset(troleSrc, 14.5, Math.PI / 2));
      }
    } catch {
      // Fallback gracefully to the built-in procedural PBR transit models
    }
  }

  private getStationTrackYaw(idx: number): number {
    const prev = METRO_STATIONS[Math.max(0, idx - 1)];
    const curr = METRO_STATIONS[idx];
    const next = METRO_STATIONS[Math.min(METRO_STATIONS.length - 1, idx + 1)];
    if (idx === 0) return Math.atan2(next.x - curr.x, next.z - curr.z);
    if (idx === METRO_STATIONS.length - 1) return Math.atan2(curr.x - prev.x, curr.z - prev.z);
    const dx1 = curr.x - prev.x;
    const dz1 = curr.z - prev.z;
    const l1 = Math.hypot(dx1, dz1) || 1;
    const dx2 = next.x - curr.x;
    const dz2 = next.z - curr.z;
    const l2 = Math.hypot(dx2, dz2) || 1;
    return Math.atan2(dx1 / l1 + dx2 / l2, dz1 / l1 + dz2 / l2);
  }

  /** Exact world-space 3D centerline of station `idx`'s underground track bed (local x=-5.6, z=-42). */
  private getStationTrackPos(idx: number): { x: number; y: number; z: number } {
    const st = METRO_STATIONS[idx];
    const yaw = this.getStationTrackYaw(idx);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const lx = -5.6;
    const lz = -42.0;
    return {
      x: st.x + lx * c + lz * s,
      y: this.groundY(st.x, st.z) + METRO_TUNNEL_DEPTH,
      z: st.z - lx * s + lz * c,
    };
  }

  private createSignMaterial(
    bgCss: string,
    accentCss: string,
    title: string,
    subtitle: string,
    fallbackHex: number,
    textCss = '#f8fafc',
  ): THREE.MeshBasicMaterial {
    if (typeof document === 'undefined') {
      return new THREE.MeshBasicMaterial({ color: fallbackHex });
    }
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (!ctx) return new THREE.MeshBasicMaterial({ color: fallbackHex });
    ctx.fillStyle = bgCss;
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = accentCss;
    ctx.fillRect(0, 0, 512, 14);
    ctx.fillRect(0, 114, 512, 14);
    ctx.fillStyle = textCss;
    ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, 52);
    ctx.fillStyle = accentCss;
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(subtitle, 256, 90);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: tex });
  }

  /**
   * Builds the continuous illuminated subterranean Metro de Quito Línea 1 tunnel connecting all 5 stations
   * at groundY + METRO_TUNNEL_DEPTH with dark concrete arch walls, twin steel rails, concrete sleepers,
   * overhead catenary wire, and spaced warm/white tunnel ring lights.
   */
  private buildSubterraneanTunnel(): THREE.Group {
    const tunnel = new THREE.Group();
    tunnel.name = 'MetroQuitoSubterraneanTunnel';

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.92,
      metalness: 0.08,
      side: THREE.BackSide,
    });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.95, metalness: 0.05 });
    const ribMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78, metalness: 0.12 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.88 });
    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88, metalness: 0.05 });
    const catenaryMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.85 });
    const coolLedMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    const warmLedMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });

    const sleeperGeo = new THREE.BoxGeometry(2.35, 0.12, 0.24);
    const ribGeo = new THREE.TorusGeometry(4.02, 0.16, 6, 14, Math.PI);
    const ledGeo = new THREE.BoxGeometry(2.1, 0.12, 0.42);
    const hangerGeo = new THREE.BoxGeometry(0.08, 0.45, 0.08);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < METRO_STATIONS.length - 1; i++) {
      const a = this.getStationTrackPos(i);
      const b = this.getStationTrackPos(i + 1);
      const ay = a.y;
      const by = b.y;
      const dx = b.x - a.x;
      const dy = by - ay;
      const dz = b.z - a.z;
      const horizLen = Math.hypot(dx, dz) || 1;
      const len = Math.hypot(horizLen, dy);
      const yaw = Math.atan2(dx, dz);
      const pitch = -Math.atan2(dy, horizLen);
      const midX = (a.x + b.x) * 0.5;
      const midY = (ay + by) * 0.5;
      const midZ = (a.z + b.z) * 0.5;

      const seg = new THREE.Group();
      seg.position.set(midX, midY, midZ);
      seg.rotation.order = 'YXZ';
      seg.rotation.y = yaw;
      seg.rotation.x = pitch;

      // Subterranean arched/cylindrical dark concrete bore
      const bore = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, len, 14, 1, true), wallMat);
      bore.rotation.x = Math.PI / 2;
      bore.position.y = 2.4;
      seg.add(bore);

      // Flat concrete trackbed floor inside tunnel
      const trackBed = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.24, len), floorMat);
      trackBed.position.y = -0.12;
      seg.add(trackBed);

      // Twin steel running rails
      for (const rx of [-0.75, 0.75]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, len), railMat);
        rail.position.set(rx, 0.13, 0);
        seg.add(rail);
      }

      // Overhead catenary contact wire + messenger cable
      const contactWire = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, len), catenaryMat);
      contactWire.position.set(0, 4.35, 0);
      const messengerWire = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, len), catenaryMat);
      messengerWire.position.set(0, 4.78, 0);
      seg.add(contactWire, messengerWire);

      // Concrete sleepers (InstancedMesh for crisp detail with 1 draw call per segment)
      const sleeperCount = Math.max(4, Math.floor(len / 2.2));
      const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
      for (let s = 0; s < sleeperCount; s++) {
        const sz = -len * 0.5 + ((s + 0.5) / sleeperCount) * len;
        dummy.position.set(0, 0.04, sz);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        sleepers.setMatrixAt(s, dummy.matrix);
      }
      sleepers.instanceMatrix.needsUpdate = true;
      seg.add(sleepers);

      // Spaced tunnel arch ribs, catenary hangers & alternating warm/white ring LEDs every 16m
      const ringCount = Math.max(2, Math.floor(len / 16));
      const ribs = new THREE.InstancedMesh(ribGeo, ribMat, ringCount);
      const hangers = new THREE.InstancedMesh(hangerGeo, catenaryMat, ringCount);
      const coolCount = Math.ceil(ringCount / 2);
      const warmCount = Math.floor(ringCount / 2);
      const coolLeds = new THREE.InstancedMesh(ledGeo, coolLedMat, Math.max(1, coolCount));
      const warmLeds = new THREE.InstancedMesh(ledGeo, warmLedMat, Math.max(1, warmCount));
      let ci = 0;
      let wi = 0;
      for (let r = 0; r < ringCount; r++) {
        const rz = -len * 0.5 + ((r + 0.5) / ringCount) * len;
        dummy.position.set(0, 2.35, rz);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        ribs.setMatrixAt(r, dummy.matrix);

        dummy.position.set(0, 4.56, rz);
        dummy.updateMatrix();
        hangers.setMatrixAt(r, dummy.matrix);

        dummy.position.set(0, 5.85, rz);
        dummy.updateMatrix();
        if (r % 2 === 0 && ci < coolCount) {
          coolLeds.setMatrixAt(ci++, dummy.matrix);
        } else if (wi < warmCount) {
          warmLeds.setMatrixAt(wi++, dummy.matrix);
        }
      }
      ribs.instanceMatrix.needsUpdate = true;
      hangers.instanceMatrix.needsUpdate = true;
      coolLeds.instanceMatrix.needsUpdate = true;
      warmLeds.instanceMatrix.needsUpdate = true;
      seg.add(ribs, hangers, coolLeds);
      if (warmCount > 0) seg.add(warmLeds);

      tunnel.add(seg);
    }
    return tunnel;
  }

  /**
   * Builds a true surface-to-subterranean Metro de Quito Línea 1 station:
   * - Surface access canopy (heritage stone for San Francisco, glass park pavilion for La Carolina,
   *   modern steel/glass for Blanco stations), glowing M totem, overhead name bar, glass railings,
   *   and visible descending stairs + escalator going DOWN into the ground.
   * - Enclosed underground station chamber (28m x 14m x 5.2m) at METRO_TUNNEL_DEPTH with station-colored
   *   ceramic wall panels, curved concrete vault ceiling with linear LED strips, grey granite platforms
   *   with yellow tactile edge strips, transparent glass Platform Screen Doors (PSDs), hanging LED arrival
   *   boards, stainless benches, and turnstile entry gates at the bottom of the escalator.
   */
  private buildMetroStation(st: MetroStation, idx: number): THREE.Group {
    const g = new THREE.Group();
    g.name = `MetroStation_${st.id}`;
    const y = this.groundY(st.x, st.z);
    g.position.set(st.x, y, st.z);
    g.rotation.y = this.getStationTrackYaw(idx);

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
    const metroRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.2 });
    const metroBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35, metalness: 0.2 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, metalness: 0.06 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.88, metalness: 0.05 });
    const stationColorMat = new THREE.MeshStandardMaterial({ color: st.colorHex, roughness: 0.38, metalness: 0.15 });
    const stationAccentMat = new THREE.MeshStandardMaterial({ color: st.accentHex, roughness: 0.35, metalness: 0.25 });
    const graniteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.76, metalness: 0.1 });
    const tactileYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45, metalness: 0.1 });
    const whiteLedMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const cyanLedMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const greenLedMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const redLedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const darkShaftMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.95, side: THREE.DoubleSide });

    // =========================================================================
    // 1) GRAND SURFACE ACCESS PAVILION & WIDE STAIRWELL / ESCALATOR PORTAL (y = 0)
    // =========================================================================
    const surface = new THREE.Group();
    surface.name = `MetroSurface_${st.id}`;

    // Wide architectural granite entrance plaza apron (13.6m x 14.8m)
    const plazaApron = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.22, 14.8), isSanFrancisco ? stoneMat : graniteMat);
    plazaApron.position.set(0, 0.11, 0.4);
    surface.add(plazaApron);

    // Perimeter stone/concrete curbs framing the wide 8.2m stairwell opening
    const curbL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.36, 12.6), isSanFrancisco ? stoneMat : concreteMat);
    curbL.position.set(-4.8, 0.18, 0);
    const curbR = curbL.clone();
    curbR.position.x = 4.8;
    const curbBack = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.36, 1.4), isSanFrancisco ? stoneMat : concreteMat);
    curbBack.position.set(0, 0.18, -5.8);
    surface.add(curbL, curbR, curbBack);

    // Grand Metro de Quito architectural canopy (11.6m wide x 13.4m deep x 5.2m tall!)
    const roofMat = isSanFrancisco ? stoneMat : isLaCarolina ? stationAccentMat : steelMat;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.34, 13.4), roofMat);
    roof.position.set(0, 5.15, 0);
    roof.rotation.x = 0.03;
    const roofSkylight = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.1, 11.2), glassMat);
    roofSkylight.position.set(0, 5.28, 0);
    roofSkylight.rotation.x = 0.03;
    const roofStripe = new THREE.Mesh(new THREE.BoxGeometry(11.9, 0.22, 13.5), stationAccentMat);
    roofStripe.position.set(0, 4.92, 0);
    roofStripe.rotation.x = 0.03;
    // Recessed ceiling LED strips under the entrance canopy
    for (const lx of [-3.2, 0, 3.2]) {
      const canopyLed = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 11.6), whiteLedMat);
      canopyLed.position.set(lx, 4.95, 0);
      surface.add(canopyLed);
    }
    surface.add(roof, roofSkylight, roofStripe);

    // Tall architectural support columns + tempered glass windscreens around the wide entrance
    for (const sx of [-5.2, 5.2]) {
      for (const sz of [-5.8, -1.8, 2.2, 5.8]) {
        const col = new THREE.Mesh(
          new THREE.BoxGeometry(isSanFrancisco ? 0.52 : 0.3, 5.0, isSanFrancisco ? 0.52 : 0.3),
          isSanFrancisco ? stoneMat : steelMat,
        );
        col.position.set(sx, 2.55, sz);
        surface.add(col);
      }
      const glassWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4.2, 11.8), glassMat);
      glassWall.position.set(sx, 2.3, 0);
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 11.8), steelMat);
      railTop.position.set(sx, 1.25, 0);
      surface.add(glassWall, railTop);
    }
    const backGlass = new THREE.Mesh(new THREE.BoxGeometry(10.2, 4.2, 0.12), glassMat);
    backGlass.position.set(0, 2.3, -5.8);
    surface.add(backGlass);

    // Large overhead glowing station portal signboard
    const signMat = this.createSignMaterial('#0f172a', accentCss, st.name.toUpperCase(), 'METRO DE QUITO · LÍNEA 1 · ACCESO', st.accentHex);
    const nameBar = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.05, 0.34), signMat);
    nameBar.position.set(0, 4.35, 6.55);
    surface.add(nameBar);

    // Tall iconic glowing blue/red Metro de Quito "M" totem pylon (6.4m tall)
    const totem = new THREE.Mesh(new THREE.BoxGeometry(1.45, 6.4, 0.52), metroBlue);
    totem.position.set(6.4, 3.2, 6.0);
    const mBox = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.56, 0.58), metroRed);
    mBox.position.set(6.4, 5.35, 6.0);
    const mGlowMat = this.createSignMaterial('#dc2626', '#f8fafc', 'M', 'LÍNEA 1', 0xef4444);
    const mFaceF = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 1.38), mGlowMat);
    mFaceF.position.set(6.4, 5.35, 6.31);
    const mFaceB = mFaceF.clone();
    mFaceB.rotation.y = Math.PI;
    mFaceB.position.z = 5.69;
    const totemStrip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.4, 0.56), whiteLedMat);
    totemStrip.position.set(7.12, 2.25, 6.0);
    surface.add(totem, mBox, mFaceF, mFaceB, totemStrip);

    // Enclosed descending escalator & staircase tunnel connecting surface (z = -1, y = 0)
    // seamlessly down into the underground station hall (z = -23, y = METRO_TUNNEL_DEPTH + 0.85)
    const platformDrop = Math.abs(METRO_TUNNEL_DEPTH + 0.85); // 13.15m
    const rampRun = 22.0; // z from -1.0 to -23.0
    const slopeLen = Math.hypot(rampRun, platformDrop);
    const slopePitch = Math.atan2(platformDrop, rampRun);
    const midZ = -1.0 - rampRun * 0.5;
    const midY = -platformDrop * 0.5;

    // Solid enclosed escalator tunnel shell (walls, sloped ceiling, floor) — ZERO sky leaks while walking down!
    const escTunnelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88, metalness: 0.08 });
    const rampFloor = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.4, slopeLen + 1.2), darkShaftMat);
    rampFloor.position.set(0, midY - 0.25, midZ);
    rampFloor.rotation.x = slopePitch;
    const rampCeiling = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.45, slopeLen + 1.6), escTunnelMat);
    rampCeiling.position.set(0, midY + 4.35, midZ);
    rampCeiling.rotation.x = slopePitch;
    surface.add(rampFloor, rampCeiling);

    for (const sx of [-3.85, 3.85]) {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 5.2, slopeLen + 1.4), stationColorMat);
      sideWall.position.set(sx, midY + 2.0, midZ);
      sideWall.rotation.x = slopePitch;
      const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.35, slopeLen + 1.2), stationAccentMat);
      sideTrim.position.set(sx, midY + 3.2, midZ);
      sideTrim.rotation.x = slopePitch;
      surface.add(sideWall, sideTrim);
    }

    // Overhead glowing LED strips along the descending escalator tunnel ceiling
    for (let l = 0; l < 5; l++) {
      const frac = (l + 0.5) / 5;
      const ly = -frac * platformDrop + 4.0;
      const lz = -1.0 - frac * rampRun;
      const tubeLed = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.12, 0.35), whiteLedMat);
      tubeLed.position.set(0, ly, lz);
      surface.add(tubeLed);
    }

    // Wide descending granite stairs (left 3.2m) & twin stainless escalators (right 3.2m)
    const stepCount = 36;
    for (let s = 0; s < stepCount; s++) {
      const frac = s / (stepCount - 1);
      const sy = -frac * platformDrop;
      const sz = -1.0 - frac * rampRun;

      const stairStep = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.24, 0.68), graniteMat);
      stairStep.position.set(-1.8, sy - 0.1, sz);
      surface.add(stairStep);

      const escStep = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.22, 0.64), steelMat);
      escStep.position.set(1.8, sy - 0.1, sz);
      const escEdge = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.04, 0.07), cyanLedMat);
      escEdge.position.set(1.8, sy + 0.02, sz + 0.28);
      surface.add(escStep, escEdge);
    }

    // Sloped glass escalator balustrades + black moving handrails
    for (const bx of [0.15, 3.45]) {
      const balustrade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.05, slopeLen), glassMat);
      balustrade.position.set(bx, midY + 0.65, midZ);
      balustrade.rotation.x = slopePitch;
      const handrail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, slopeLen), darkSteelMat);
      handrail.position.set(bx, midY + 1.2, midZ);
      handrail.rotation.x = slopePitch;
      surface.add(balustrade, handrail);
    }

    g.add(surface);

    // =========================================================================
    // 2) COMPLETELY SEALED, SPACIOUS SUBTERRANEAN STATION HALL (20m x 40m x 7.6m)
    //    Connected DIRECTLY to the bottom of the escalator tunnel at z = -22!
    // =========================================================================
    const chamber = new THREE.Group();
    chamber.name = `MetroSubterraneanChamber_${st.id}`;
    chamber.position.set(-5.6, METRO_TUNNEL_DEPTH, -42.0);

    const chamberLen = 40;
    const chamberHalfW = 10.0;
    const chamberH = 7.6;
    const platformH = 0.85;

    // Solid opaque concrete outer shell (floor slab + solid ceiling slab so ZERO sky or outside ever leaks!)
    const solidShellMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9, metalness: 0.08 });
    const ceilingSlab = new THREE.Mesh(new THREE.BoxGeometry(chamberHalfW * 2 + 1.0, 0.5, chamberLen + 1.0), solidShellMat);
    ceilingSlab.position.set(0, chamberH + 0.25, 0);
    chamber.add(ceilingSlab);

    // Track bed concrete slab + twin steel rails + overhead catenary inside station
    const trackSlab = new THREE.Mesh(new THREE.BoxGeometry(chamberHalfW * 2 + 0.8, 0.36, chamberLen + 0.8), darkShaftMat);
    trackSlab.position.y = -0.18;
    chamber.add(trackSlab);
    const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.88 });
    for (const rx of [-0.75, 0.75]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, chamberLen), railMat);
      rail.position.set(rx, 0.12, 0);
      chamber.add(rail);
    }
    const stationCatenary = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, chamberLen), steelMat);
    stationCatenary.position.set(0, 4.35, 0);
    chamber.add(stationCatenary);

    // Architectural concrete ceiling ribs + 5 bright white linear LED light troughs
    for (let rz = -16; rz <= 16; rz += 8) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(chamberHalfW * 2 - 0.4, 0.42, 0.55), concreteMat);
      beam.position.set(0, chamberH - 0.22, rz);
      chamber.add(beam);
    }
    for (const lx of [-6.8, -3.4, 0, 3.4, 6.8]) {
      const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, chamberLen - 2), whiteLedMat);
      ledStrip.position.set(lx, chamberH - 0.45, 0);
      chamber.add(ledStrip);
    }

    // Solid end portal bulkheads framing the subterranean tunnel entrances at z = ±20m
    // (Leave wide open doorway on the +Z right-platform side so the escalator tunnel enters seamlessly!)
    for (const ez of [-chamberLen * 0.5, chamberLen * 0.5]) {
      const isEscalatorEnd = ez > 0;
      const leftWing = new THREE.Mesh(new THREE.BoxGeometry(7.9, chamberH, 0.6), concreteMat);
      leftWing.position.set(-6.05, chamberH * 0.5, ez);
      chamber.add(leftWing);
      if (!isEscalatorEnd) {
        const rightWing = new THREE.Mesh(new THREE.BoxGeometry(7.9, chamberH, 0.6), concreteMat);
        rightWing.position.set(6.05, chamberH * 0.5, ez);
        chamber.add(rightWing);
      } else {
        const portalHeader = new THREE.Mesh(new THREE.BoxGeometry(7.9, chamberH - 4.4, 0.6), concreteMat);
        portalHeader.position.set(6.05, 4.4 + (chamberH - 4.4) * 0.5, ez);
        chamber.add(portalHeader);
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.4, chamberH - 4.4, 0.6), concreteMat);
      lintel.position.set(0, 4.4 + (chamberH - 4.4) * 0.5, ez);
      chamber.add(lintel);
    }

    // Hanging LED arrival boards ("PRÓXIMO TREN · LÍNEA 1")
    const arrivalSignMat = this.createSignMaterial(
      '#020617',
      '#facc15',
      'PRÓXIMO TREN · LÍNEA 1',
      `${st.name.toUpperCase()} · 2 MIN`,
      0xfacc15,
      '#fef08a',
    );

    // Twin wide side platforms (7.9m wide each!)
    for (const side of [-1, 1]) {
      // Non-slip grey granite platform floor
      const plat = new THREE.Mesh(new THREE.BoxGeometry(7.9, platformH, chamberLen), graniteMat);
      plat.position.set(side * 6.05, platformH * 0.5, 0);
      chamber.add(plat);

      // Bright yellow tactile safety edge strip along platform brink
      const tactile = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, chamberLen), tactileYellowMat);
      tactile.position.set(side * 2.35, platformH + 0.02, 0);
      chamber.add(tactile);

      // Full-height solid station-colored ceramic outer walls (from y=0 all the way to y=chamberH!)
      const wallX = side * (chamberHalfW - 0.16);
      const ceramicWall = new THREE.Mesh(new THREE.BoxGeometry(0.36, chamberH, chamberLen), stationColorMat);
      ceramicWall.position.set(wallX, chamberH * 0.5, 0);
      const kickPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.6, chamberLen), darkSteelMat);
      kickPlate.position.set(wallX, platformH + 0.3, 0);
      const steelBand = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, chamberLen), steelMat);
      steelBand.position.set(wallX, platformH + 2.4, 0);
      const accentBand = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, chamberLen), stationAccentMat);
      accentBand.position.set(wallX, platformH + 4.4, 0);
      chamber.add(ceramicWall, kickPlate, steelBand, accentBand);

      // Architectural platform columns supporting the vaulted hall
      for (const cz of [-12, -4, 4, 12]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, chamberH - platformH, 10), steelMat);
        col.position.set(side * 6.8, platformH + (chamberH - platformH) * 0.5, cz);
        chamber.add(col);
      }

      // San Francisco: illuminated heritage art panels along the yellow underground corridor!
      if (isSanFrancisco) {
        const artColors = [0xfef08a, 0xfde047, 0xfdba74, 0xfecdd3];
        for (let a = 0; a < 4; a++) {
          const az = -12 + a * 8;
          const frame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.0, 3.4), darkSteelMat);
          frame.position.set(wallX - side * 0.2, platformH + 2.6, az);
          const panel = new THREE.Mesh(
            new THREE.BoxGeometry(0.1, 1.7, 3.1),
            new THREE.MeshBasicMaterial({ color: artColors[a] }),
          );
          panel.position.set(wallX - side * 0.24, platformH + 2.6, az);
          chamber.add(frame, panel);
        }
      }

      // La Carolina: modern turquoise tiled platform inlay strip
      if (isLaCarolina) {
        const tileStrip = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.03, chamberLen - 2), stationColorMat);
        tileStrip.position.set(side * 5.8, platformH + 0.015, 0);
        chamber.add(tileStrip);
      }

      // Transparent glass Platform Screen Doors (PSD) separating passengers from the track bed
      const psdX = side * 2.08;
      const psdGlass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.45, chamberLen - 0.8), glassMat);
      psdGlass.position.set(psdX, platformH + 1.225, 0);
      const psdHeader = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, chamberLen - 0.4), steelMat);
      psdHeader.position.set(psdX, platformH + 2.6, 0);
      const psdAccent = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, chamberLen - 0.4), stationAccentMat);
      psdAccent.position.set(psdX, platformH + 2.75, 0);
      chamber.add(psdGlass, psdHeader, psdAccent);

      for (let pz = -16; pz <= 16; pz += 4) {
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.55, 0.14), steelMat);
        mullion.position.set(psdX, platformH + 1.28, pz);
        const statusLed = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.22), greenLedMat);
        statusLed.position.set(psdX, platformH + 2.56, pz);
        chamber.add(mullion, statusLed);
      }

      // Overhead hanging LED arrival boards ("PRÓXIMO TREN · LÍNEA 1")
      for (const bz of [-8, 8]) {
        const board = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.72, 0.22), arrivalSignMat);
        board.position.set(side * 4.8, platformH + 4.2, bz);
        for (const rx of [-1.2, 1.2]) {
          const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.2, 6), steelMat);
          rod.position.set(side * 4.8 + rx, platformH + 5.65, bz);
          chamber.add(rod);
        }
        chamber.add(board);
      }

      // Stainless steel platform benches
      for (const bz of [-12, 0, 12]) {
        const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 2.6), steelMat);
        benchSeat.position.set(side * 8.1, platformH + 0.48, bz);
        const benchBack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 2.6), steelMat);
        benchBack.position.set(side * 8.45, platformH + 0.74, bz);
        const legA = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.46, 0.1), darkSteelMat);
        legA.position.set(side * 8.1, platformH + 0.23, bz - 1.0);
        const legB = legA.clone();
        legB.position.z = bz + 1.0;
        chamber.add(benchSeat, benchBack, legA, legB);
      }
    }

    // Turnstile entry gates at the bottom of the escalator / stairs on the right platform end
    for (let t = 0; t < 5; t++) {
      const tx = 3.1 + t * 1.2;
      const gateBody = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.05, 1.2), steelMat);
      gateBody.position.set(tx, platformH + 0.525, 14.5);
      const readerLed = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.06, 0.26),
        t < 4 ? greenLedMat : redLedMat,
      );
      readerLed.position.set(tx, platformH + 1.08, 14.9);
      chamber.add(gateBody, readerLed);
      if (t < 4) {
        const flap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.8, 0.06), glassMat);
        flap.position.set(tx + 0.6, platformH + 0.58, 14.5);
        chamber.add(flap);
      }
    }

    // Grand illuminated "SALIDA A LA CALLE ↑" exit arch at the underground escalator landing
    const exitSignMat = this.createSignMaterial('#065f46', '#34d399', 'SALIDA A LA CALLE', 'ESCALERAS · SUBIR ↑', 0x10b981, '#ecfdf5');
    const exitSign = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.9, 0.24), exitSignMat);
    exitSign.position.set(5.6, platformH + 3.8, 18.8);
    const exitGlowStrip = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 0.9), greenLedMat);
    exitGlowStrip.position.set(5.6, platformH + 0.04, 18.4);
    chamber.add(exitSign, exitGlowStrip);

    g.add(chamber);
    return g;
  }

  /**
   * Builds a realistic 6-car articulated CAF Inneo MQ117 Metro de Quito train:
   * - Aerodynamic silver/white front & rear cabs with sloped dark windshield, glowing LED destination bar
   *   ("QUITUMBE ↔ EL LABRADOR"), twin LED headlights & red taillights,
   * - Distinctive Metro de Quito red & blue horizontal side stripes,
   * - Transparent panoramic side windows showing blue longitudinal seats, vertical & horizontal stainless
   *   grab poles, bright white interior LED ceiling strips, and animated double-leaf sliding doors!
   */
  private buildMetroTrain(): THREE.Group {
    const root = new THREE.Group();
    root.name = 'MetroDeQuito_CAF_Inneo_MQ117';

    const silverBody = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.22, metalness: 0.58 });
    const cabSilver = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.68 });
    const redStripeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3, metalness: 0.32 });
    const blueStripeMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.3, metalness: 0.32 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.1 });
    const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.5 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      roughness: 0.06,
      metalness: 0.85,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const windshieldMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.08,
      metalness: 0.92,
      transparent: true,
      opacity: 0.82,
    });
    const seatBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.62, metalness: 0.1 });
    const seatRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.62, metalness: 0.1 });
    const stainlessMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.9 });
    const ceilingLedMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const headlightMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const taillightMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const destBarMat = this.createSignMaterial(
      '#090d16',
      '#f97316',
      'QUITUMBE ↔ EL LABRADOR',
      'METRO DE QUITO · L1',
      0xf97316,
      '#fdba74',
    );

    const carCount = 6;
    const carLen = 4.3;
    const carPitch = 4.68;
    const startZ = -((carCount - 1) * carPitch) * 0.5;

    for (let i = 0; i < carCount; i++) {
      const carZ = startZ + i * carPitch;
      const car = new THREE.Group();
      car.position.z = carZ;

      // Chassis floor + bogie undercarriage + roof + HVAC pod + bright white interior LED ceiling strips
      const floor = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.32, carLen), floorMat);
      floor.position.y = 0.48;
      const bogie = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.34, carLen - 0.6), darkTrimMat);
      bogie.position.y = 0.2;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.28, carLen), silverBody);
      roof.position.y = 3.22;
      const hvac = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.22, 1.9), darkTrimMat);
      hvac.position.y = 3.45;
      car.add(floor, bogie, roof, hvac);

      for (const lx of [-0.55, 0.55]) {
        const roofLed = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, carLen - 0.45), ceilingLedMat);
        roofLed.position.set(lx, 3.05, 0);
        car.add(roofLed);
      }

      // Side walls: lower silver skirt + Metro de Quito red & blue horizontal stripes + panoramic windows + sliding doors
      for (const sx of [-1.34, 1.34]) {
        const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.96, carLen - 0.06), silverBody);
        lowerWall.position.set(sx, 1.06, 0);
        const redStripe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.22, carLen - 0.04), redStripeMat);
        redStripe.position.set(sx, 1.18, 0);
        const blueStripe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.16, carLen - 0.04), blueStripeMat);
        blueStripe.position.set(sx, 0.94, 0);
        const upperHeader = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, carLen - 0.06), silverBody);
        upperHeader.position.set(sx, 2.98, 0);

        // Panoramic glass side windows flanking the central double-leaf doorway
        for (const wz of [-1.42, 1.42]) {
          const win = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.32, 1.34), glassMat);
          win.position.set(sx, 2.22, wz);
          car.add(win);
        }

        // Animated double-leaf sliding doors
        for (const dir of [-1, 1] as const) {
          const baseZ = dir * 0.34;
          const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.08, 0.64), glassMat);
          doorLeaf.position.set(sx * 1.02, 1.72, baseZ);
          const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.85, 0.64), silverBody);
          doorFrame.position.set(0, -0.62, 0);
          doorLeaf.add(doorFrame);
          this.metroDoors.push({ mesh: doorLeaf, baseZ, dir });
          car.add(doorLeaf);
        }

        car.add(lowerWall, redStripe, blueStripe, upperHeader);
      }

      // Visible Interior: blue longitudinal seats + priority red seat + vertical & horizontal stainless grab poles
      for (const sx of [-0.96, 0.96]) {
        for (const sz of [-1.42, 1.42]) {
          const seat = new THREE.Mesh(
            new THREE.BoxGeometry(0.5, 0.42, 1.24),
            i === 0 && sz < 0 ? seatRedMat : seatBlueMat,
          );
          seat.position.set(sx, 0.85, sz);
          const backrest = new THREE.Mesh(
            new THREE.BoxGeometry(0.1, 0.52, 1.24),
            i === 0 && sz < 0 ? seatRedMat : seatBlueMat,
          );
          backrest.position.set(sx + (sx > 0 ? 0.22 : -0.22), 1.24, sz);
          car.add(seat, backrest);
        }

        // Overhead horizontal stainless grab pole running full car length
        const horizRail = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, carLen - 0.35, 6), stainlessMat);
        horizRail.rotation.x = Math.PI / 2;
        horizRail.position.set(sx * 0.62, 2.48, 0);
        car.add(horizRail);
      }

      // Vertical stainless center stanchion grab poles
      for (const pz of [-1.4, 0, 1.4]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 2.45, 6), stainlessMat);
        pole.position.set(0, 1.86, pz);
        car.add(pole);
      }

      // Aerodynamic front & rear CAF Inneo cabs on cars 0 (-Z) and 5 (+Z)
      if (i === 0 || i === carCount - 1) {
        const endSign = i === carCount - 1 ? 1 : -1;
        const cab = new THREE.Group();
        cab.position.z = endSign * (carLen * 0.5);

        // Aerodynamic silver/white nose fairing & lower bumper skirt
        const noseLower = new THREE.Mesh(new THREE.BoxGeometry(2.68, 1.02, 0.95), cabSilver);
        noseLower.position.set(0, 1.02, endSign * 0.42);
        const noseBumper = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.34, 0.35), darkTrimMat);
        noseBumper.position.set(0, 0.56, endSign * 0.88);
        const noseRedBand = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.22, 0.96), redStripeMat);
        noseRedBand.position.set(0, 1.18, endSign * 0.42);

        // Sloped dark aerodynamic windshield
        const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.38, 0.14), windshieldMat);
        windshield.position.set(0, 2.15, endSign * 0.62);
        windshield.rotation.x = endSign * -0.34;

        // Sloped cab roof brow
        const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.26, 0.72), cabSilver);
        cabRoof.position.set(0, 3.08, endSign * 0.28);

        // Glowing LED destination bar ("QUITUMBE ↔ EL LABRADOR")
        const destBar = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.26, 0.12), destBarMat);
        destBar.position.set(0, 2.86, endSign * 0.52);
        if (endSign < 0) destBar.rotation.y = Math.PI;

        // Twin LED headlights (front +Z) & red taillights (rear -Z)
        const lampMat = endSign > 0 ? headlightMat : taillightMat;
        for (const lx of [-0.88, 0.88]) {
          const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.14), lampMat);
          lamp.position.set(lx, 1.02, endSign * 0.91);
          cab.add(lamp);
        }

        cab.add(noseLower, noseBumper, noseRedBand, windshield, cabRoof, destBar);
        car.add(cab);
      }

      // Flexible articulated accordion gangway connecting adjacent cars
      if (i < carCount - 1) {
        const bellows = new THREE.Mesh(new THREE.BoxGeometry(2.32, 2.52, 0.48), darkTrimMat);
        bellows.position.set(0, 1.82, carZ + carPitch * 0.5);
        root.add(bellows);
      }

      root.add(car);
    }

    return root;
  }

  /**
   * Builds a 2-body Articulated Trolebús de Quito with flexible bellows, roof pantographs,
   * transparent panoramic windows, and visible interior seats + handrails!
   */
  private buildArticulatedTrole(): { front: THREE.Group; rear: THREE.Group } {
    const bodyWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.35 });
    const troleGreen = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.35, metalness: 0.3 });
    const troleBlue = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.3 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.78, metalness: 0.25 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      roughness: 0.08,
      metalness: 0.85,
      transparent: true,
      opacity: 0.26,
    });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.7 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.7 });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    const makeBody = (isFront: boolean): THREE.Group => {
      const g = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.28, 6.2), darkMat);
      floor.position.y = 0.55;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.22, 6.2), bodyWhite);
      roof.position.y = 2.85;
      const roofLight = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.06, 5.2), ledMat);
      roofLight.position.y = 2.7;
      g.add(floor, roof, roofLight);

      for (const sx of [-1.18, 1.18]) {
        const lower = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 6.1), bodyWhite);
        lower.position.set(sx, 1.05, 0);
        const stripeG = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.24, 6.1), troleGreen);
        stripeG.position.set(sx, 1.12, 0);
        const stripeB = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.16, 6.1), troleBlue);
        stripeB.position.set(sx, 0.85, 0);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.2, 5.8), glassMat);
        glass.position.set(sx, 2.12, 0);
        g.add(lower, stripeG, stripeB, glass);
      }

      // Visible interior seats + handrails
      for (let z = -2.2; z <= 2.2; z += 1.4) {
        for (const sx of [-0.75, 0.75]) {
          const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.55), seatMat);
          seat.position.set(sx, 0.9, z);
          g.add(seat);
        }
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.1, 6), railMat);
        bar.position.set(0, 1.72, z);
        g.add(bar);
      }

      // Wheels
      for (const sx of [-1.15, 1.15]) {
        for (const wz of [-1.8, 1.8]) {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 10), darkMat);
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(sx, 0.42, wz);
          g.add(wheel);
        }
      }

      if (isFront) {
        const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.25, 0.1), glassMat);
        windshield.position.set(0, 2.1, 3.12);
        const destLed = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.24, 0.12), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
        destLed.position.set(0, 2.72, 3.12);
        // Articulated black accordion bellows at the rear of the front body
        const bellows = new THREE.Mesh(new THREE.BoxGeometry(2.25, 2.15, 1.15), darkMat);
        bellows.position.set(0, 1.72, -3.55);
        g.add(windshield, destLed, bellows);
      } else {
        // Dual roof trolley poles / pantographs on rear car
        for (const sx of [-0.45, 0.45]) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.6, 6), darkMat);
          pole.position.set(sx, 3.85, -1.2);
          pole.rotation.x = -0.75;
          g.add(pole);
        }
      }
      return g;
    };

    return { front: makeBody(true), rear: makeBody(false) };
  }

  private buildTroleStop(x: number, z: number): THREE.Group {
    const g = new THREE.Group();
    const y = this.groundY(x, z);
    g.position.set(x, y, z);
    const plat = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.55, 10),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 }),
    );
    plat.position.y = 0.28;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(3.5, 0.18, 10.4),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.4 }),
    );
    roof.position.y = 3.1;
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 2.5, 9.6),
      new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.32, roughness: 0.1 }),
    );
    glass.position.set(1.5, 1.7, 0);
    g.add(plat, roof, glass);
    return g;
  }

  private buildTollBooth(id: string, name: string, x: number, z: number, yaw: number): void {
    const y = this.groundY(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = yaw;

    const concrete = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.7 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.35, metalness: 0.4 });
    const booth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.8, 3.2), concrete);
    booth.position.set(-4.6, 1.4, 0);
    const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.7, 4.8, 0.7), concrete);
    pillarR.position.set(4.6, 2.4, 0);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.75, 4.4), canopyMat);
    canopy.position.set(0, 4.9, 0);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), lampMat);
    lamp.position.set(0, 4.35, 2.2);

    // Animated barrier arm pivoted at the booth
    const arm = new THREE.Group();
    arm.position.set(-3.4, 1.15, 0);
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.16, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 }),
    );
    bar.position.x = 3.4;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 0.18), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
    stripe.position.x = 3.4;
    arm.add(bar, stripe);

    g.add(booth, pillarR, canopy, lamp, arm);
    this.group.add(g);
    this.tolls.push({ id, name, x, z, yaw, arm, lampMat, state: 'closed', timer: 0 });
  }

  private buildParade(): THREE.Group {
    const g = new THREE.Group();
    const outfits = [0xdc2626, 0xfacc15, 0x1d4ed8, 0x10b981, 0xf97316, 0x7e22ce];
    const brass = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.85 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xc98b63, roughness: 0.75 });

    for (let i = 0; i < 6; i++) {
      const m = new THREE.Group();
      const row = Math.floor(i / 2);
      const col = i % 2 === 0 ? -1.1 : 1.1;
      m.position.set(col, 0, -row * 2.1);

      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.34, 1.15, 8),
        new THREE.MeshStandardMaterial({ color: outfits[i], roughness: 0.7 }),
      );
      body.position.y = 0.75;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), skin);
      head.position.y = 1.52;
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.18, 8), new THREE.MeshStandardMaterial({ color: 0x1c1917 }));
      hat.position.y = 1.75;
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 8), brass);
      horn.rotation.x = Math.PI / 2;
      horn.position.set(0.24, 1.25, 0.38);
      m.add(body, head, hat, horn);
      this.paradeMembers.push(m);
      g.add(m);
    }

    // Leading Tricolor Parade Banner
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.9, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    banner.position.set(0, 2.2, 1.4);
    g.add(banner);
    return g;
  }

  /** Pay $1 at a nearby toll booth to smoothly open the barrier. */
  payToll(tollId: string): boolean {
    const toll = this.tolls.find((t) => t.id === tollId && t.state === 'closed');
    if (!toll) return false;
    toll.state = 'open';
    toll.timer = 9;
    toll.lampMat.color.setHex(0x22c55e);
    return true;
  }

  /** Snap underground Metro train near the station where the player boards so the 1st-person ride starts cleanly. */
  boardMetroAt(stationId: string): MetroStation {
    const idx = Math.max(0, METRO_STATIONS.findIndex((s) => s.id === stationId));
    const st = METRO_STATIONS[idx];
    const isLast = idx >= METRO_STATIONS.length - 1;
    this.metroDir = isLast ? -1 : 1;
    this.metroSeg = idx;
    this.metroT = 0.02;
    this.metroDwell = 0.4;
    this.metroStationIdx = idx;
    this.metroCurrentStationName = st.name;
    const tr = this.getStationTrackPos(idx);
    this.metroX = tr.x;
    this.metroY = tr.y;
    this.metroZ = tr.z;
    const nextIdx = isLast ? idx - 1 : idx + 1;
    const nextTr = this.getStationTrackPos(nextIdx);
    this.metroYaw = Math.atan2(nextTr.x - tr.x, nextTr.z - tr.z);
    this.metroTrain.position.set(this.metroX, this.metroY, this.metroZ);
    this.metroTrain.rotation.order = 'YXZ';
    this.metroTrain.rotation.y = this.metroYaw;
    this.metroTrain.rotation.x = 0;
    return METRO_STATIONS[(idx + 1) % METRO_STATIONS.length];
  }

  /** Nearest Metro station to the current underground train position (used when exiting to street level). */
  nearestMetroStation(): MetroStation {
    let best = METRO_STATIONS[0];
    let bestD = Infinity;
    for (const st of METRO_STATIONS) {
      const d = Math.hypot(this.metroX - st.x, this.metroZ - st.z);
      if (d < bestD) {
        bestD = d;
        best = st;
      }
    }
    return best;
  }

  /** Ride Metro de Quito to the next station along Line 1! */
  nextMetroStation(currentId: string): MetroStation {
    const idx = METRO_STATIONS.findIndex((s) => s.id === currentId);
    const next = METRO_STATIONS[(Math.max(0, idx) + 1) % METRO_STATIONS.length];
    this.metroStationIdx = METRO_STATIONS.indexOf(next);
    return next;
  }

  /** Converts world (wx, wz) into local chamber coordinates of station `stationId`. */
  private toStationLocal(stationId: string, wx: number, wz: number): { lx: number; lz: number; st: MetroStation; idx: number } | null {
    const idx = METRO_STATIONS.findIndex((s) => s.id === stationId);
    if (idx < 0) return null;
    const st = METRO_STATIONS[idx];
    const yaw = this.getStationTrackYaw(idx);
    const dx = wx - st.x;
    const dz = wz - st.z;
    const c = Math.cos(-yaw);
    const s = Math.sin(-yaw);
    return { lx: dx * c + dz * s, lz: -dx * s + dz * c, st, idx };
  }

  /** Converts local chamber coordinates (lx, lz) into world coordinates of station `stationId`. */
  private fromStationLocal(stationId: string, lx: number, lz: number): { x: number; y: number; z: number; yaw: number; station: MetroStation } | null {
    const idx = METRO_STATIONS.findIndex((s) => s.id === stationId);
    if (idx < 0) return null;
    const st = METRO_STATIONS[idx];
    const yaw = this.getStationTrackYaw(idx);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    return {
      x: st.x + lx * c + lz * s,
      y: this.groundY(st.x, st.z) + METRO_TUNNEL_DEPTH + 0.85,
      z: st.z - lx * s + lz * c,
      yaw,
      station: st,
    };
  }

  /** Spawn point on the lit underground platform when stepping off the Metro train. */
  enterMetroStation(stationId: string): { x: number; y: number; z: number; yaw: number; station: MetroStation } | null {
    const pt = this.fromStationLocal(stationId, 0, -34.0);
    if (!pt) return null;
    return { ...pt, yaw: pt.yaw }; // Facing toward the escalator / platform center
  }

  /** Street-level exit point just outside the grand station pavilion (used only for fast-exit button). */
  exitMetroStationToStreet(stationId: string): { x: number; y: number; z: number; station: MetroStation } | null {
    const pt = this.fromStationLocal(stationId, 0, 5.5);
    if (!pt) return null;
    return { x: pt.x, y: this.groundY(pt.x, pt.z), z: pt.z, station: pt.station };
  }

  /** Walkable continuous floor Y along BOTH the descending escalator ramp (z ∈ [-23, 1]) AND the underground platform (z ∈ [-61, -22]). */
  metroPlatformStandAt(stationId: string, wx: number, wz: number): number | null {
    const loc = this.toStationLocal(stationId, wx, wz);
    if (!loc) return null;
    const baseY = this.groundY(loc.st.x, loc.st.z);
    const platY = baseY + METRO_TUNNEL_DEPTH + 0.85;
    // 1) Continuous descending/ascending escalator & staircase ramp (zero teleport!)
    if (loc.lz >= -23.0 && loc.lz <= 1.2) {
      if (Math.abs(loc.lx) > 3.35) return null;
      const frac = Math.max(0, Math.min(1, (-1.0 - loc.lz) / 22.0));
      return baseY + frac * (METRO_TUNNEL_DEPTH + 0.85);
    }
    // 2) Wide underground right platform (inside the 20m x 40m sealed hall, centered at lx=-5.6, lz=-42)
    if (loc.lz >= -60.8 && loc.lz < -23.0) {
      if (loc.lx < -3.35 || loc.lx > 3.85) return null;
      return platY;
    }
    return null;
  }

  /** Ceiling height inside the underground Metro vault for camera clamping. */
  metroPlatformCeiling(stationId: string): number {
    const st = METRO_STATIONS.find((s) => s.id === stationId);
    if (!st) return 0;
    return this.groundY(st.x, st.z) + METRO_TUNNEL_DEPTH + 6.5;
  }

  /** Clamps 3rd-person camera strictly inside EITHER the enclosed escalator tunnel OR the sealed underground hall. */
  clampMetroCamera(stationId: string, camX: number, camY: number, camZ: number): { x: number; y: number; z: number } {
    const loc = this.toStationLocal(stationId, camX, camZ);
    if (!loc) return { x: camX, y: camY, z: camZ };
    const baseY = this.groundY(loc.st.x, loc.st.z);
    const platY = baseY + METRO_TUNNEL_DEPTH + 0.85;
    if (loc.lz > -22.5) {
      // Inside descending escalator tunnel
      const clampedLx = Math.max(-3.1, Math.min(3.1, loc.lx));
      const clampedLz = Math.max(-22.5, Math.min(1.5, loc.lz));
      const frac = Math.max(0, Math.min(1, (-1.0 - clampedLz) / 22.0));
      const rampY = baseY + frac * (METRO_TUNNEL_DEPTH + 0.85);
      const world = this.fromStationLocal(stationId, clampedLx, clampedLz);
      if (!world) return { x: camX, y: camY, z: camZ };
      const clampedY = Math.max(rampY + 0.75, Math.min(rampY + 3.45, camY));
      return { x: world.x, y: clampedY, z: world.z };
    }
    // Inside spacious 20m x 40m sealed underground station hall
    const clampedLx = Math.max(-3.2, Math.min(3.7, loc.lx));
    const clampedLz = Math.max(-60.4, Math.min(-22.5, loc.lz));
    const world = this.fromStationLocal(stationId, clampedLx, clampedLz);
    if (!world) return { x: camX, y: camY, z: camZ };
    const clampedY = Math.max(platY + 0.85, Math.min(platY + 5.6, camY));
    return { x: world.x, y: clampedY, z: world.z };
  }

  /** True if the player walked into the top of a surface Metro escalator portal (seamless zero-teleport entry!). */
  findSurfaceStairwell(wx: number, wz: number): MetroStation | null {
    for (const st of METRO_STATIONS) {
      const loc = this.toStationLocal(st.id, wx, wz);
      if (loc && Math.abs(loc.lx) < 3.25 && loc.lz < -0.5 && loc.lz > -4.5) return st;
    }
    return null;
  }

  /** True if the player walked all the way back UP the escalator out to street level (seamless zero-teleport exit!). */
  isAtUndergroundExit(stationId: string, wx: number, wz: number): boolean {
    const loc = this.toStationLocal(stationId, wx, wz);
    return loc !== null && loc.lz > 0.35;
  }

  findPrompt(px: number, pz: number, activeMetroStationId?: string | null): TransitPrompt | null {
    if (activeMetroStationId) {
      const loc = this.toStationLocal(activeMetroStationId, px, pz);
      if (loc) {
        if (loc.lz > -22.5) {
          return { id: loc.st.id, label: `Subir a la calle · ${loc.st.name}`, kind: 'metro_exit' };
        }
        return { id: loc.st.id, label: `Subir al Tren Metro · Línea 1 ($0.45)`, kind: 'metro' };
      }
    }
    for (const st of METRO_STATIONS) {
      if (Math.hypot(px - st.x, pz - st.z) < 9.5) {
        return { id: st.id, label: `Bajar al ${st.name} (Andén)`, kind: 'metro_enter' };
      }
    }
    if (Math.hypot(px - this.troleX, pz - this.troleZ) < 6.0) {
      return { id: 'trole', label: 'Subir al Trolebús Articulado', kind: 'trole' };
    }
    for (const toll of this.tolls) {
      if (toll.state === 'closed' && Math.hypot(px - toll.x, pz - toll.z) < 9.5) {
        return { id: toll.id, label: `Pagar ${toll.name} ($1)`, kind: 'toll' };
      }
    }
    if (this.paradeCooldown <= 0 && Math.hypot(px - this.paradeX, pz - this.paradeZ) < 7.0) {
      return { id: 'parade', label: 'Unirse a la Banda de Pueblo (+$30)', kind: 'parade' };
    }
    return null;
  }

  claimParadeBonus(): boolean {
    if (this.paradeCooldown > 0) return false;
    this.paradeCooldown = 20;
    return true;
  }

  update(
    dt: number,
    elapsed: number,
    px: number,
    pz: number,
    playerSpeed: number,
    onTollSmash?: (tollName: string) => void,
    py?: number,
  ): void {
    if (dt <= 0) return;
    this.paradeCooldown = Math.max(0, this.paradeCooldown - dt);

    // 1) Animate 6-car CAF Inneo MQ117 train STRICTLY along the 3D subterranean tunnel rails (never clipping hills or houses!)
    let metroPitch = 0;
    if (this.metroDwell > 0) {
      this.metroDwell -= dt;
      const openAmt = Math.sin(Math.min(1, this.metroDwell / 3.2) * Math.PI) * 0.56;
      for (const door of this.metroDoors) {
        door.mesh.position.z = door.baseZ + door.dir * openAmt;
      }
      const tr = this.getStationTrackPos(this.metroStationIdx);
      this.metroX = tr.x;
      this.metroZ = tr.z;
      this.metroY = tr.y;
      this.metroYaw = this.getStationTrackYaw(this.metroStationIdx);
    } else {
      for (const door of this.metroDoors) {
        door.mesh.position.z = door.baseZ;
      }
      const nextIdx = this.metroSeg + this.metroDir;
      if (nextIdx < 0 || nextIdx >= METRO_STATIONS.length) {
        this.metroDir = this.metroDir === 1 ? -1 : 1;
      }
      const targetIdx = Math.max(0, Math.min(METRO_STATIONS.length - 1, this.metroSeg + this.metroDir));
      const a = this.getStationTrackPos(this.metroSeg);
      const b = this.getStationTrackPos(targetIdx);
      const ay = a.y;
      const by = b.y;
      const horizLen = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      this.metroT += (22 * dt) / horizLen;
      if (this.metroT >= 1) {
        this.metroT = 0;
        this.metroSeg = targetIdx;
        this.metroStationIdx = targetIdx;
        this.metroCurrentStationName = METRO_STATIONS[targetIdx].name;
        this.metroDwell = 3.0;
        if (targetIdx === 0) this.metroDir = 1;
        else if (targetIdx === METRO_STATIONS.length - 1) this.metroDir = -1;
      }
      this.metroX = a.x + (b.x - a.x) * this.metroT;
      this.metroZ = a.z + (b.z - a.z) * this.metroT;
      // Linear 3D interpolation between station depths = exact centerline of the subterranean concrete tunnel!
      this.metroY = ay + (by - ay) * this.metroT;
      this.metroYaw = Math.atan2(b.x - a.x, b.z - a.z);
      metroPitch = -Math.atan2(by - ay, horizLen);
    }
    this.metroTrain.position.set(this.metroX, this.metroY, this.metroZ);
    this.metroTrain.rotation.order = 'YXZ';
    this.metroTrain.rotation.y = this.metroYaw;
    this.metroTrain.rotation.x = metroPitch;

    // 2) Animate Articulated Trolebús (front + trailing rear articulated body)
    if (this.troleDwell > 0) {
      this.troleDwell -= dt;
    } else {
      const [ax, az] = TROLE_ROUTE[this.troleSeg];
      const [bx, bz] = TROLE_ROUTE[(this.troleSeg + 1) % TROLE_ROUTE.length];
      const len = Math.hypot(bx - ax, bz - az) || 1;
      this.troleT += (8.5 * dt) / len;
      if (this.troleT >= 1) {
        this.troleT = 0;
        this.troleSeg = (this.troleSeg + 1) % (TROLE_ROUTE.length - 1);
        this.troleDwell = 2.8;
      }
      this.troleX = ax + (bx - ax) * this.troleT;
      this.troleZ = az + (bz - az) * this.troleT;
      this.troleY = this.groundY(this.troleX, this.troleZ);
      const targetYaw = Math.atan2(bx - ax, bz - az);
      this.troleYaw += angleTo(this.troleYaw, targetYaw) * Math.min(1, dt * 6);
      this.troleRearYaw += angleTo(this.troleRearYaw, this.troleYaw) * Math.min(1, dt * 3.2);
    }
    this.troleFront.position.set(this.troleX, this.troleY, this.troleZ);
    this.troleFront.rotation.y = this.troleYaw;
    const rx = this.troleX - Math.sin(this.troleRearYaw) * 6.9;
    const rz = this.troleZ - Math.cos(this.troleRearYaw) * 6.9;
    this.troleRear.position.set(rx, this.groundY(rx, rz), rz);
    this.troleRear.rotation.y = this.troleRearYaw;

    // 3) Update Panamericana Toll Booth barriers (auto-smash ONLY if physically on the road, NEVER when flying overhead!)
    for (const toll of this.tolls) {
      const tollGroundY = this.groundY(toll.x, toll.z);
      const onRoadLevel = py === undefined || Math.abs(py - tollGroundY) < 4.0;
      if (toll.state === 'closed' && onRoadLevel && playerSpeed > 10.5 && Math.hypot(px - toll.x, pz - toll.z) < 4.5) {
        toll.state = 'broken';
        toll.timer = 14;
        toll.lampMat.color.setHex(0xf97316);
        onTollSmash?.(toll.name);
      }
      if (toll.timer > 0) {
        toll.timer -= dt;
        if (toll.timer <= 0) {
          toll.state = 'closed';
          toll.lampMat.color.setHex(0xef4444);
          toll.arm.rotation.y = 0;
        }
      }
      const targetZ = toll.state === 'open' ? 1.35 : toll.state === 'broken' ? 1.85 : 0;
      toll.arm.rotation.z += (targetZ - toll.arm.rotation.z) * Math.min(1, dt * 8);
      if (toll.state === 'broken') {
        toll.arm.rotation.y += dt * 4;
      }
    }

    // 4) Animate Banda de Pueblo Parade marching in formation
    const [px0, pz0] = PARADE_ROUTE[this.paradeSeg];
    const [px1, pz1] = PARADE_ROUTE[(this.paradeSeg + 1) % PARADE_ROUTE.length];
    const pLen = Math.hypot(px1 - px0, pz1 - pz0) || 1;
    this.paradeT += (2.4 * dt) / pLen;
    if (this.paradeT >= 1) {
      this.paradeT = 0;
      this.paradeSeg = (this.paradeSeg + 1) % (PARADE_ROUTE.length - 1);
    }
    this.paradeX = px0 + (px1 - px0) * this.paradeT;
    this.paradeZ = pz0 + (pz1 - pz0) * this.paradeT;
    this.paradeY = this.groundY(this.paradeX, this.paradeZ);
    this.paradeGroup.position.set(this.paradeX, this.paradeY, this.paradeZ);
    this.paradeGroup.rotation.y = Math.atan2(px1 - px0, pz1 - pz0);
    for (let i = 0; i < this.paradeMembers.length; i++) {
      this.paradeMembers[i].position.y = Math.abs(Math.sin(elapsed * 7 + i * 0.8)) * 0.16;
    }
  }

  dispose(): void {
    const disposeMat = (mat: THREE.Material): void => {
      const withMap = mat as THREE.MeshBasicMaterial;
      if (withMap.map) withMap.map.dispose();
      mat.dispose();
    };
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach(disposeMat);
        else disposeMat(m.material);
      }
    });
    this.group.removeFromParent();
  }
}
