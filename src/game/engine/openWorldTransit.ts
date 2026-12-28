import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const TRANSIT_GLB_URL = new URL('../../assets/models/pack_transit_quito.glb', import.meta.url).href;

export interface MetroStation {
  id: string;
  name: string;
  x: number;
  z: number;
}

export const METRO_TUNNEL_DEPTH = -9.5;

export const METRO_STATIONS: readonly MetroStation[] = [
  { id: 'quitumbe', name: 'Metro Quitumbe · Sur', x: 86, z: 256 },
  { id: 'el_recreo', name: 'Metro El Recreo · Sur', x: 42, z: 142 },
  { id: 'san_francisco', name: 'Metro San Francisco · Centro', x: -24, z: 18 },
  { id: 'la_carolina', name: 'Metro La Carolina · Parque', x: -34, z: -140 },
  { id: 'el_labrador', name: 'Metro El Labrador · Norte', x: -110, z: -245 },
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
  kind: 'metro' | 'trole' | 'toll' | 'parade';
}

// Real North-South Quito Trolebús Exclusive Corridor (Quitumbe/Recreo -> Santo Domingo -> El Ejido -> Colón -> La Y / Labrador)
const TROLE_ROUTE: [number, number][] = [
  [44, 168],
  [12, 92],
  [-12, 34],
  [-18, -58],
  [-26, -130],
  [-86, -225],
  [-26, -130],
  [-18, -58],
  [-12, 34],
  [12, 92],
  [44, 168],
];

export const TROLE_STOPS: ReadonlyArray<{ name: string; x: number; z: number }> = [
  { name: 'Parada Trole El Recreo', x: 44, z: 168 },
  { name: 'Parada Trole Santo Domingo', x: -12, z: 34 },
  { name: 'Parada Trole El Ejido', x: -18, z: -58 },
  { name: 'Parada Trole Colón', x: -26, z: -130 },
  { name: 'Parada Trole La Y · Labrador', x: -86, z: -225 },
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
 * 1. Metro de Quito (4 real stations + transparent CAF train with visible seats/handrails/doors)
 * 2. Articulated Trolebús de Quito (2-body bus with flexible bellows, pantographs & visible interior)
 * 3. Panamericana Toll Booths (pay $1 to raise barrier OR smash through at speed -> Chapa +1 star!)
 * 4. Banda de Pueblo Parade (6 animated marching musicians & tricolor banner)
 */
export class OpenWorldTransit {
  readonly group = new THREE.Group();

  // Metro de Quito showcase train + station portals
  private metroStationGroups: THREE.Group[] = [];
  private metroTrain: THREE.Group;
  private metroDoors: THREE.Mesh[] = [];
  private metroSeg = 0;
  private metroT = 0;
  private metroDwell = 0;
  public metroX = METRO_STATIONS[1].x;
  public metroY = 0;
  public metroZ = METRO_STATIONS[1].z;
  public metroYaw = 0;
  public metroStationIdx = 1;

  // Articulated Trolebús (front + rear articulated bodies)
  private troleFront: THREE.Group;
  private troleRear: THREE.Group;
  private troleSeg = 0;
  private troleT = 0;
  private troleDwell = 0;
  public troleX = 44;
  public troleY = 0;
  public troleZ = 168;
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

    // 1) Build Metro de Quito surface portals + subterranean tunnel + CAF train
    for (const st of METRO_STATIONS) {
      const sg = this.buildMetroStation(st);
      this.metroStationGroups.push(sg);
      this.group.add(sg);
    }
    this.group.add(this.buildSubterraneanTunnel());
    this.metroTrain = this.buildMetroTrain();
    this.group.add(this.metroTrain);

    // 2) Build Articulated Trolebús with transparent interior + real Quito North-South corridor stops
    const { front, rear } = this.buildArticulatedTrole();
    this.troleFront = front;
    this.troleRear = rear;
    this.group.add(front, rear);
    for (const stop of TROLE_STOPS) {
      this.group.add(this.buildTroleStop(stop.x + 3.4, stop.z));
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

      const mats = {
        white: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.26, metalness: 0.25 }),
        red: new THREE.MeshStandardMaterial({ color: 0xd92638, roughness: 0.32, metalness: 0.18 }),
        blue: new THREE.MeshStandardMaterial({ color: 0x1d63b8, roughness: 0.32, metalness: 0.2 }),
        green: new THREE.MeshStandardMaterial({ color: 0x0f9d58, roughness: 0.3, metalness: 0.18 }),
        yellow: new THREE.MeshStandardMaterial({ color: 0xf5c518, roughness: 0.25, metalness: 0.65 }),
        darkSteel: new THREE.MeshStandardMaterial({ color: 0x252a32, roughness: 0.48, metalness: 0.65 }),
        rubber: new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.88, metalness: 0.05 }),
        rim: new THREE.MeshStandardMaterial({ color: 0xcfd6de, roughness: 0.22, metalness: 0.85 }),
        floor: new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.82, metalness: 0.08 }),
        concrete: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.86, metalness: 0.04 }),
        glass: new THREE.MeshStandardMaterial({
          color: 0xa9d6f5,
          roughness: 0.06,
          metalness: 0.25,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
        }),
        ledWhite: new THREE.MeshBasicMaterial({ color: 0xfefce8 }),
        ledAmber: new THREE.MeshBasicMaterial({ color: 0xff9f1a }),
      };

      const styleSplineTree = (obj: THREE.Object3D): void => {
        obj.traverse((child) => {
          const m = child as THREE.Mesh;
          if (!m.isMesh) return;
          const n = m.name || '';
          if (/Glass|Windshield|CanopyGlass/i.test(n)) m.material = mats.glass;
          else if (/FrontDisplay/i.test(n)) m.material = mats.ledAmber;
          else if (/LED|Light|SignText/i.test(n)) m.material = mats.ledWhite;
          else if (/StripeGreen/i.test(n)) m.material = mats.green;
          else if (/StripeRed|RedBand|FasciaRed|TotemCap|Tail|DriverSeat|SeatR[LR]|BackR[LR]/i.test(n)) m.material = mats.red;
          else if (/StripeBlue|FasciaBlue|TotemBody|FrontBrow|Bench_\d|Seat|Back/i.test(n)) m.material = mats.blue;
          else if (/Pole(?!Base)|Grab|Tactile|TrolleyPole/i.test(n)) m.material = mats.yellow;
          else if (/Rim/i.test(n)) m.material = mats.rim;
          else if (/Wheel|Bellows/i.test(n)) m.material = mats.rubber;
          else if (/Underframe|Chassis|Bogie|Bumper|HVAC|_AC|Col_|Beam_|Rail|Console|Dash|PoleBase|Shoe|BenchLeg/i.test(n)) {
            m.material = mats.darkSteel;
          } else if (/Platform/i.test(n)) m.material = mats.concrete;
          else if (/Floor|TrackBed/i.test(n)) m.material = mats.floor;
          else m.material = mats.white;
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

      // 1) Swap in Spline MetroDeQuito_CAF (22m 2-car train with visible interior)
      const metroSrc = root.getObjectByName('MetroDeQuito_CAF');
      if (metroSrc) {
        this.metroDoors = [];
        this.metroTrain.clear();
        this.metroTrain.add(normalizeAsset(metroSrc, 22, Math.PI / 2));
      }

      // 2) Swap in Spline EstacionMetroQuito at all 4 Quito Metro stations
      const stationSrc = root.getObjectByName('EstacionMetroQuito');
      if (stationSrc) {
        for (const sg of this.metroStationGroups) {
          sg.clear();
          sg.add(normalizeAsset(stationSrc, 18, 0));
        }
      }

      // 3) Swap in Spline TrolebusQuito_Articulado (14.5m articulated bus with bellows & pantographs)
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

  /**
   * Builds the subterranean Metro de Quito Line 1 tunnel connecting all 5 stations at METRO_TUNNEL_DEPTH
   * with concrete tunnel arch ribs and warm tunnel LED lighting so riding inside the train feels real!
   */
  private buildSubterraneanTunnel(): THREE.Group {
    const tunnel = new THREE.Group();
    tunnel.name = 'MetroQuitoSubterraneanTunnel';
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.9,
      metalness: 0.1,
      side: THREE.BackSide,
    });
    const ribMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.85 });

    for (let i = 0; i < METRO_STATIONS.length - 1; i++) {
      const a = METRO_STATIONS[i];
      const b = METRO_STATIONS[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const midX = (a.x + b.x) * 0.5;
      const midZ = (a.z + b.z) * 0.5;

      const seg = new THREE.Group();
      seg.position.set(midX, METRO_TUNNEL_DEPTH, midZ);
      seg.rotation.y = yaw;

      // Subterranean cylindrical concrete bore
      const bore = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, len, 10, 1, true), wallMat);
      bore.rotation.x = Math.PI / 2;
      bore.position.y = 2.6;
      seg.add(bore);

      // Steel tracks on tunnel floor
      for (const rx of [-0.75, 0.75]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, len), railMat);
        rail.position.set(rx, 0.08, 0);
        seg.add(rail);
      }

      // Lit concrete tunnel rings every 18m for strong sense of speed inside the train
      const ringCount = Math.max(2, Math.floor(len / 18));
      for (let r = 1; r < ringCount; r++) {
        const rz = -len * 0.5 + (r / ringCount) * len;
        const rib = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.16, 6, 12, Math.PI), ribMat);
        rib.position.set(0, 2.4, rz);
        seg.add(rib);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.35), ledMat);
        strip.position.set(0, 5.5, rz);
        seg.add(strip);
      }
      tunnel.add(seg);
    }
    return tunnel;
  }

  private buildMetroStation(st: MetroStation): THREE.Group {
    const g = new THREE.Group();
    const y = this.groundY(st.x, st.z);
    g.position.set(st.x, y, st.z);

    const steel = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.28, metalness: 0.65 });
    const glass = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      roughness: 0.08,
      metalness: 0.85,
      transparent: true,
      opacity: 0.36,
    });
    const metroRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.2 });
    const metroBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35, metalness: 0.2 });
    const concrete = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.82, metalness: 0.05 });

    // Modern curved glass canopy over metro access stairs
    const base = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.24, 9.2), concrete);
    base.position.y = 0.12;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.22, 9.4), steel);
    roof.position.set(0, 3.6, 0);
    roof.rotation.x = 0.05;
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.3, 8.8), glass);
    sideL.position.set(-3.0, 1.85, 0);
    const sideR = sideL.clone();
    sideR.position.x = 3.0;

    // Illuminated red/blue Metro de Quito totem ("M")
    const totem = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.8, 0.4), metroBlue);
    totem.position.set(3.8, 2.4, 4.2);
    const mBox = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.16, 0.46), metroRed);
    mBox.position.set(3.8, 4.1, 4.2);
    const ledSign = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.52, 0.24),
      new THREE.MeshBasicMaterial({ color: 0xef4444 }),
    );
    ledSign.position.set(0, 3.32, 4.6);

    // Interior stairs descending into lit subway hall
    for (let s = 0; s < 5; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.2, 0.8), concrete);
      step.position.set(0, 0.15 - s * 0.14, 2.6 - s * 0.9);
      g.add(step);
    }

    g.add(base, roof, sideL, sideR, totem, mBox, ledSign);
    return g;
  }

  /**
   * Builds a realistic 2-car CAF Metro de Quito train with transparent windows,
   * visible interior blue/red seats, yellow handrails, and animated sliding doors!
   */
  private buildMetroTrain(): THREE.Group {
    const root = new THREE.Group();
    const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.45 });
    const red = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3, metalness: 0.35 });
    const blue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.3, metalness: 0.35 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.1 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      roughness: 0.06,
      metalness: 0.85,
      transparent: true,
      opacity: 0.26,
    });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.7 });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });

    for (const carZ of [-5.8, 5.8]) {
      const car = new THREE.Group();
      car.position.z = carZ;

      // Floor + Roof + Lower side skirt (leaves upper windows open so interior is 100% visible!)
      const floor = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.32, 10.8), floorMat);
      floor.position.y = 0.45;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.3, 10.8), white);
      roof.position.y = 3.15;
      const roofLed = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 9.6), ledMat);
      roofLed.position.y = 2.96;

      for (const sx of [-1.32, 1.32]) {
        const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 10.6), white);
        lowerWall.position.set(sx, 1.05, 0);
        const redStripe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.24, 10.6), red);
        redStripe.position.set(sx, 1.12, 0);
        const blueStripe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.16, 10.6), blue);
        blueStripe.position.set(sx, 0.86, 0);
        const windowGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.35, 10.2), glassMat);
        windowGlass.position.set(sx, 2.25, 0);
        car.add(lowerWall, redStripe, blueStripe, windowGlass);

        // Animated sliding doors
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.1, 1.4), glassMat);
        door.position.set(sx * 1.02, 1.65, 0);
        this.metroDoors.push(door);
        car.add(door);
      }

      // Visible Interior: longitudinal blue/red seats + yellow vertical handrails
      for (let s = -3.8; s <= 3.8; s += 1.5) {
        if (Math.abs(s) < 0.9) continue; // Doorway gap
        const seatMat = Math.abs(s) > 2.5 ? red : blue;
        for (const sx of [-0.92, 0.92]) {
          const seat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.42, 0.95), seatMat);
          seat.position.set(sx, 0.82, s);
          car.add(seat);
        }
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.4, 6), railMat);
        pole.position.set(0, 1.8, s);
        car.add(pole);
      }

      // Front & rear aerodynamic cab headlights
      const endZ = carZ > 0 ? 5.45 : -5.45;
      const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.3, 0.14), glassMat);
      cabGlass.position.set(0, 2.25, endZ);
      const lampL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, 0.14), ledMat);
      lampL.position.set(-0.85, 1.05, endZ);
      const lampR = lampL.clone();
      lampR.position.x = 0.85;
      car.add(floor, roof, roofLed, cabGlass, lampL, lampR);
      root.add(car);
    }

    // Flexible inter-car gangway connector
    const bellows = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 2.4, 1.0),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }),
    );
    bellows.position.y = 1.75;
    root.add(bellows);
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
    this.metroSeg = idx;
    this.metroT = 0.02;
    this.metroDwell = 0.4;
    this.metroStationIdx = idx;
    this.metroCurrentStationName = st.name;
    this.metroX = st.x;
    this.metroY = METRO_TUNNEL_DEPTH;
    this.metroZ = st.z;
    const next = METRO_STATIONS[(idx + 1) % METRO_STATIONS.length];
    this.metroYaw = Math.atan2(next.x - st.x, next.z - st.z);
    return next;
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

  findPrompt(px: number, pz: number): TransitPrompt | null {
    for (const st of METRO_STATIONS) {
      if (Math.hypot(px - st.x, pz - st.z) < 6.5) {
        return { id: st.id, label: `Subir al ${st.name} ($0.45)`, kind: 'metro' };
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
  ): void {
    if (dt <= 0) return;
    this.paradeCooldown = Math.max(0, this.paradeCooldown - dt);

    // 1) Animate Metro de Quito train underground through the Line 1 subterranean tunnel
    if (this.metroDwell > 0) {
      this.metroDwell -= dt;
      const openAmt = Math.sin(Math.min(1, this.metroDwell / 3.2) * Math.PI) * 0.65;
      for (const door of this.metroDoors) door.position.z = openAmt;
    } else {
      for (const door of this.metroDoors) door.position.z = 0;
      const a = METRO_STATIONS[this.metroSeg];
      const b = METRO_STATIONS[(this.metroSeg + 1) % METRO_STATIONS.length];
      const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      this.metroT += (22 * dt) / len;
      if (this.metroT >= 1) {
        this.metroT = 0;
        this.metroSeg = (this.metroSeg + 1) % METRO_STATIONS.length;
        this.metroStationIdx = this.metroSeg;
        this.metroCurrentStationName = METRO_STATIONS[this.metroSeg].name;
        this.metroDwell = 3.0;
      }
      this.metroX = a.x + (b.x - a.x) * this.metroT;
      this.metroZ = a.z + (b.z - a.z) * this.metroT;
      this.metroY = METRO_TUNNEL_DEPTH;
      this.metroYaw = Math.atan2(b.x - a.x, b.z - a.z);
    }
    this.metroTrain.position.set(this.metroX, this.metroY, this.metroZ);
    this.metroTrain.rotation.y = this.metroYaw;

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

    // 3) Update Panamericana Toll Booth barriers (auto-smash if player blasts through!)
    for (const toll of this.tolls) {
      if (toll.state === 'closed' && playerSpeed > 10.5 && Math.hypot(px - toll.x, pz - toll.z) < 4.5) {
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
