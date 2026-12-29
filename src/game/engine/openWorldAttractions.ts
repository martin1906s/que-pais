import * as THREE from 'three';
import { batchStaticMeshes, markDynamic } from './staticBatch';

export type EcuadorEventKind = 'none' | 'carnaval' | 'apagon' | 'ano_viejo';

export interface AttractionPrompt {
  id: string;
  label: string;
  kind: 'chiva' | 'equator_egg' | 'swing' | 'glider' | 'monigote' | 'market' | 'soccer';
}

interface MonigoteEmber {
  mesh: THREE.Mesh;
  baseX: number;
  baseZ: number;
  phase: number;
  speed: number;
  radius: number;
}

interface MonigoteSpot {
  id: string;
  x: number;
  z: number;
  burned: boolean;
  mesh: THREE.Group;
  fireGroup: THREE.Group;
  coreFlame: THREE.Mesh;
  midFlames: THREE.Mesh[];
  outerFlame: THREE.Mesh;
  glowDisc: THREE.Mesh;
  embers: MonigoteEmber[];
}

interface GliderRamp {
  name: string;
  x: number;
  z: number;
  launchYaw: number;
}

export const GLIDER_RAMPS: readonly GliderRamp[] = [
  { name: 'El Panecillo', x: 0, z: 242, launchYaw: Math.PI },
  { name: 'Laguna del Quilotoa', x: -230, z: 625, launchYaw: Math.PI },
  { name: 'Casa del Árbol (Baños)', x: 220, z: 925, launchYaw: Math.PI },
];

const CHIVA_LOOP: [number, number][] = [
  [-90, 36],
  [80, 36],
  [80, -3],
  [80, -204],
  [-90, -204],
  [-90, 36],
];

const TRAIN_TRACK: [number, number][] = [
  [150, 276],
  [115, 420],
  [115, 620],
  [115, 820],
  [135, 976],
];

/**
 * Iconic, 100% Ecuadorian open-world attractions (zero AI cost, instanced/lightweight):
 * 1. Chiva Fiestera Móvil (party bus looping Quito Centro with neon lights)
 * 2. Tren Andino a vapor (Chimbacalle -> Sierra, rideable roof!)
 * 3. Mitad del Mundo (0°0'0" Equator line + Egg-on-Nail challenge + low-gravity jump)
 * 4. Columpio del Fin del Mundo (Baños animated swing)
 * 5. Rampas de Vuelo en Poncho-Ala (Panecillo, Quilotoa, Baños)
 * 6. Cascarita (Spontaneous street soccer at El Arbolito & Puerto Sur)
 * 7. Mercado de Trueque ("¿Y la Yapa?" bargaining stall)
 * 8. Monigotes de Año Viejo (burnable effigies in Quito & Guayaquil)
 */
export class OpenWorldAttractions {
  readonly group = new THREE.Group();

  // Chiva Fiestera
  private chiva: THREE.Group;
  private chivaLights: THREE.MeshBasicMaterial[] = [];
  private chivaSeg = 0;
  private chivaT = 0;
  public chivaX = -90;
  public chivaY = 0;
  public chivaZ = 36;
  public chivaYaw = 0;

  // Tren Andino
  private train: THREE.Group;
  private trainSeg = 0;
  private trainT = 0;
  private trainDir = 1;
  public trainX = 150;
  public trainY = 0;
  public trainZ = 276;
  public trainYaw = 0;

  // Columpio de Baños
  private swingPivot: THREE.Group;
  public readonly swingPos = { x: 214, z: 938 };

  // Mitad del Mundo (0°0'0")
  public readonly equatorPos = { x: 20, z: -592 };

  // Mercado de Otavalo / Plaza de Ponchos (Trueque)
  public readonly marketPos = { x: 18, z: 24 };

  // Cascarita (Street Soccer)
  private soccerBall: THREE.Mesh;
  private ballPos = new THREE.Vector3(90, 0, -310);
  private ballVel = new THREE.Vector2(0, 0);
  private readonly goalPos = { x: 90, z: -296 };
  private goalCooldown = 0;

  // Monigotes de Año Viejo
  private monigotes: MonigoteSpot[] = [];
  private textures: THREE.Texture[] = [];

  // Peña Quiteña / Discoteca 3D abierta
  private discoBeams: THREE.Group;
  private discoFloorMat: THREE.MeshBasicMaterial;
  public readonly discoPos = { x: -26, z: -12 };

  private groundY: (x: number, z: number) => number;

  constructor(groundY: (x: number, z: number) => number) {
    this.groundY = groundY;
    this.group.name = 'OpenWorldAttractions';

    // 1) Chiva Fiestera Quiteña
    this.chiva = this.buildChiva();
    this.group.add(this.chiva);

    // 2) Tren Andino a vapor
    this.train = this.buildTrain();
    this.group.add(this.train);

    // 3) Línea Equinoccial + Pedestal del Huevo en el Clavo (Mitad del Mundo)
    const eqY = groundY(this.equatorPos.x, this.equatorPos.z);
    const eqLine = new THREE.Mesh(
      new THREE.BoxGeometry(28, 0.08, 0.45),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    eqLine.position.set(this.equatorPos.x, eqY + 0.08, this.equatorPos.z);
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.52, 1.15, 10),
      new THREE.MeshLambertMaterial({ color: 0xd6d3d1 }),
    );
    pedestal.position.set(this.equatorPos.x, eqY + 0.58, this.equatorPos.z);
    const egg = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8).scale(1, 1.35, 1),
      new THREE.MeshLambertMaterial({ color: 0xfef3c7 }),
    );
    egg.position.set(this.equatorPos.x, eqY + 1.34, this.equatorPos.z);
    this.group.add(eqLine, pedestal, egg);

    // 4) Columpio del Fin del Mundo (Baños)
    const swY = groundY(this.swingPos.x, this.swingPos.z);
    const frame = new THREE.Group();
    frame.position.set(this.swingPos.x, swY, this.swingPos.z);
    const wood = new THREE.MeshLambertMaterial({ color: 0x78350f });
    for (const sx of [-1.4, 1.4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 4.6, 8), wood);
      post.position.set(sx, 2.3, 0);
      frame.add(post);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.2, 8), wood);
    bar.rotation.z = Math.PI / 2;
    bar.position.y = 4.55;
    frame.add(bar);
    this.swingPivot = new THREE.Group();
    this.swingPivot.position.y = 4.5;
    const ropeMat = new THREE.MeshLambertMaterial({ color: 0xd6c7a9 });
    for (const sx of [-0.45, 0.45]) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.1, 6), ropeMat);
      rope.position.set(sx, -1.55, 0);
      this.swingPivot.add(rope);
    }
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.48), wood);
    seat.position.y = -3.1;
    this.swingPivot.add(seat);
    frame.add(this.swingPivot);
    this.group.add(frame);

    // 5) Rampas de Poncho-Ala (Panecillo, Quilotoa, Baños)
    const rampMat = new THREE.MeshLambertMaterial({ color: 0xf97316 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    for (const ramp of GLIDER_RAMPS) {
      const ry = groundY(ramp.x, ramp.z);
      const rg = new THREE.Group();
      rg.position.set(ramp.x, ry, ramp.z);
      rg.rotation.y = ramp.launchYaw;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 5.2), rampMat);
      deck.position.set(0, 0.85, 0);
      deck.rotation.x = -0.26;
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.8, 4), stripeMat);
      arrow.rotation.x = Math.PI / 2;
      arrow.position.set(0, 1.5, 1.4);
      rg.add(deck, arrow);
      this.group.add(rg);
    }

    // 6) Cascarita (Balón + Arco en Parque El Arbolito)
    const goalY = groundY(this.goalPos.x, this.goalPos.z);
    const postMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    const goalGroup = new THREE.Group();
    goalGroup.position.set(this.goalPos.x, goalY, this.goalPos.z);
    for (const sx of [-2.4, 2.4]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 6), postMat);
      p.position.set(sx, 1.1, 0);
      goalGroup.add(p);
    }
    const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.9, 6), postMat);
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.y = 2.2;
    goalGroup.add(crossbar);
    this.group.add(goalGroup);

    this.ballPos.y = groundY(this.ballPos.x, this.ballPos.z) + 0.32;
    this.soccerBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 8),
      new THREE.MeshLambertMaterial({ color: 0xfef08a }),
    );
    this.soccerBall.position.copy(this.ballPos);
    this.group.add(this.soccerBall);

    // 7) Mercado Artesanal / Trueque ("¿Y la Yapa?")
    const mY = groundY(this.marketPos.x, this.marketPos.z);
    const market = new THREE.Group();
    market.position.set(this.marketPos.x, mY, this.marketPos.z);
    const ponchoColors = [0xdc2626, 0x1d4ed8, 0xfacc15, 0x10b981];
    const table = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.95, 1.4), wood);
    table.position.y = 0.48;
    market.add(table);
    ponchoColors.forEach((c, i) => {
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 1.1), new THREE.MeshLambertMaterial({ color: c }));
      cloth.position.set(-1.1 + i * 0.74, 1.02, 0);
      market.add(cloth);
    });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 2.0), new THREE.MeshLambertMaterial({ color: 0x7e22ce }));
    canopy.position.y = 2.6;
    market.add(canopy);
    this.group.add(market);

    // 8) Ultra-Realistic Monigotes de Año Viejo (Quito, Guayaquil & Cuenca)
    const monigoteSpecs: readonly {
      id: string;
      x: number;
      z: number;
      plaidBase: string;
      plaidStripe: string;
      plaidAccent: string;
      hatRibbon: number;
      yaw: number;
    }[] = [
      {
        id: 'monigote_quito',
        x: -12,
        z: 12,
        plaidBase: '#b91c1c',
        plaidStripe: '#1e293b',
        plaidAccent: '#facc15',
        hatRibbon: 0x1e3a8a,
        yaw: 0.45,
      },
      {
        id: 'monigote_gye',
        x: -630,
        z: 960,
        plaidBase: '#0f766e',
        plaidStripe: '#134e4a',
        plaidAccent: '#fbbf24',
        hatRibbon: 0xb91c1c,
        yaw: -0.35,
      },
      {
        id: 'monigote_cuenca',
        x: -32,
        z: 1278,
        plaidBase: '#7f1d1d',
        plaidStripe: '#14532d',
        plaidAccent: '#fde68a',
        hatRibbon: 0x1c1917,
        yaw: 0.25,
      },
    ];
    const denimTex = this.makeDenimTexture();
    const maskTex = this.makePapierMacheMaskTexture();
    const signTex = this.makeChaoSignTexture();
    for (const spec of monigoteSpecs) {
      const spot = this.buildMonigote(spec, denimTex, maskTex, signTex);
      this.group.add(spot.mesh);
      this.monigotes.push(spot);
    }

    // 9) Peña Quiteña / Discoteca 3D al aire libre con luces giratorias y pista neón
    const dY = groundY(this.discoPos.x, this.discoPos.z);
    const disco = new THREE.Group();
    disco.position.set(this.discoPos.x, dY, this.discoPos.z);
    this.discoFloorMat = new THREE.MeshBasicMaterial({ color: 0xec4899, transparent: true, opacity: 0.55 });
    const danceFloor = new THREE.Mesh(new THREE.CircleGeometry(5.5, 20), this.discoFloorMat);
    danceFloor.rotation.x = -Math.PI / 2;
    danceFloor.position.y = 0.08;
    const archMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 });
    for (const [ax, az] of [[-4.8, -4.8], [4.8, -4.8], [-4.8, 4.8], [4.8, 4.8]]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 4.6, 8), archMat);
      col.position.set(ax, 2.3, az);
      disco.add(col);
    }
    const truss = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.25, 10.2), archMat);
    truss.position.y = 4.65;
    this.discoBeams = new THREE.Group();
    this.discoBeams.position.y = 4.4;
    for (const [idx, hex] of [0xec4899, 0x38bdf8, 0xfacc15, 0x22c55e].entries()) {
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(1.9, 5.2, 8, 1, true),
        new THREE.MeshBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        }),
      );
      beam.position.set(Math.cos((idx * Math.PI) / 2) * 1.4, -2.5, Math.sin((idx * Math.PI) / 2) * 1.4);
      beam.rotation.z = idx % 2 === 0 ? 0.35 : -0.35;
      this.discoBeams.add(beam);
    }
    disco.add(danceFloor, truss, this.discoBeams);
    this.group.add(disco);
  }

  private trackTexture(tex: THREE.CanvasTexture | null): THREE.CanvasTexture | null {
    if (tex) this.textures.push(tex);
    return tex;
  }

  private makeDenimTexture(): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#24426b';
    ctx.fillRect(0, 0, 128, 128);
    // Diagonal denim twill weave
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.14)';
    ctx.lineWidth = 2;
    for (let i = -128; i < 256; i += 6) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 128, 128);
      ctx.stroke();
    }
    // Gold contrast outer-seam stitching
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(12, 128);
    ctx.moveTo(116, 0);
    ctx.lineTo(116, 128);
    ctx.stroke();
    ctx.setLineDash([]);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return this.trackTexture(tex);
  }

  private makeFlannelPlaidTexture(
    base: string,
    stripe: string,
    accent: string,
  ): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = stripe;
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 128; i += 32) {
      ctx.fillRect(i, 0, 12, 128);
      ctx.fillRect(0, i, 128, 12);
    }
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = accent;
    for (let i = 18; i < 128; i += 32) {
      ctx.fillRect(i, 0, 3, 128);
      ctx.fillRect(0, i, 128, 3);
    }
    ctx.globalAlpha = 1;
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return this.trackTexture(tex);
  }

  private makePapierMacheMaskTexture(): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (!ctx) return null;

    // Warm hand-painted papier-mâché base
    ctx.fillStyle = '#f3d2b3';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle paper-fiber texture mottling
    ctx.fillStyle = 'rgba(180, 130, 90, 0.14)';
    for (let i = 0; i < 36; i++) {
      ctx.fillRect((i * 47) % 240, (i * 71) % 240, 22, 10);
    }

    // Center of front face is u = 0.5 -> x = 128
    // Rosy painted cheeks
    ctx.fillStyle = 'rgba(225, 65, 65, 0.58)';
    ctx.beginPath();
    ctx.arc(92, 138, 18, 0, Math.PI * 2);
    ctx.arc(164, 138, 18, 0, Math.PI * 2);
    ctx.fill();

    // Big expressive painted eyes
    for (const ex of [102, 154]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(ex, 106, 15, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(ex + (ex < 128 ? 2 : -2), 108, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + 3, 104, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Thick arched theatrical eyebrows
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(84, 86);
    ctx.quadraticCurveTo(102, 72, 118, 84);
    ctx.moveTo(138, 84);
    ctx.quadraticCurveTo(154, 72, 172, 86);
    ctx.stroke();

    // Curled painted mustache
    ctx.fillStyle = '#292524';
    ctx.beginPath();
    ctx.moveTo(128, 144);
    ctx.quadraticCurveTo(104, 136, 88, 150);
    ctx.quadraticCurveTo(108, 154, 128, 149);
    ctx.quadraticCurveTo(148, 154, 168, 150);
    ctx.quadraticCurveTo(152, 136, 128, 144);
    ctx.fill();

    // Wide theatrical toothy grin
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.moveTo(92, 160);
    ctx.quadraticCurveTo(128, 204, 164, 160);
    ctx.quadraticCurveTo(128, 168, 92, 160);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Painted teeth
    ctx.fillStyle = '#fefce8';
    for (let tx = 100; tx <= 148; tx += 12) {
      ctx.fillRect(tx, 163, 9, 11);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return this.trackTexture(tex);
  }

  private makeChaoSignTexture(): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 160;
    const ctx = c.getContext('2d');
    if (!ctx) return null;

    // Corrugated cardboard background
    ctx.fillStyle = '#c49a6c';
    ctx.fillRect(0, 0, 256, 160);
    ctx.fillStyle = 'rgba(92, 64, 38, 0.14)';
    for (let y = 0; y < 160; y += 8) {
      ctx.fillRect(0, y, 256, 2);
    }

    // Masking tape strips on corners
    ctx.fillStyle = '#e7dec8';
    ctx.fillRect(6, 6, 36, 14);
    ctx.fillRect(214, 140, 36, 14);

    // Hand-drawn red marker border
    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, 232, 136);

    // Bold marker text: ¡CHAO 2026!
    ctx.fillStyle = '#1c1917';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('¡CHAO', 128, 56);
    ctx.fillStyle = '#dc2626';
    ctx.font = '900 48px sans-serif';
    ctx.fillText('2026!', 128, 108);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return this.trackTexture(tex);
  }

  private buildMonigote(
    spec: {
      id: string;
      x: number;
      z: number;
      plaidBase: string;
      plaidStripe: string;
      plaidAccent: string;
      hatRibbon: number;
      yaw: number;
    },
    denimTex: THREE.CanvasTexture | null,
    maskTex: THREE.CanvasTexture | null,
    signTex: THREE.CanvasTexture | null,
  ): MonigoteSpot {
    const my = this.groundY(spec.x, spec.z);
    const mg = new THREE.Group();
    mg.name = `Monigote_${spec.id}`;
    mg.position.set(spec.x, my, spec.z);
    mg.rotation.y = spec.yaw;

    const crateWoodMat = new THREE.MeshStandardMaterial({ color: 0x8d633a, roughness: 0.9 });
    const logMat = new THREE.MeshStandardMaterial({ color: 0x4b321c, roughness: 0.95 });
    const strawMat = new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.92 });
    const strawTuftMat = new THREE.MeshStandardMaterial({ color: 0xe2be74, roughness: 0.9 });
    const denimMat = new THREE.MeshStandardMaterial({
      color: denimTex ? 0xffffff : 0x24426b,
      ...(denimTex ? { map: denimTex } : {}),
      roughness: 0.85,
    });
    const cuffMat = new THREE.MeshStandardMaterial({ color: 0x7c98b8, roughness: 0.85 });
    const plaidTex = this.makeFlannelPlaidTexture(spec.plaidBase, spec.plaidStripe, spec.plaidAccent);
    const shirtMat = new THREE.MeshStandardMaterial({
      color: plaidTex ? 0xffffff : 0xb91c1c,
      ...(plaidTex ? { map: plaidTex } : {}),
      roughness: 0.82,
    });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xb69564, roughness: 0.95 });

    // 1) Spilled golden sawdust/straw mound & kindling logs around the base
    const sawdustMound = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 1.48, 0.22, 14),
      strawMat,
    );
    sawdustMound.position.y = 0.1;
    mg.add(sawdustMound);

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.3;
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.92, 7), logMat);
      log.position.set(Math.cos(ang) * 0.82, 0.14, Math.sin(ang) * 0.82);
      log.rotation.z = Math.PI / 2 - 0.18;
      log.rotation.y = ang + 0.6;
      mg.add(log);
    }

    // 2) Rustic slatted wooden crate base
    const crate = new THREE.Group();
    crate.position.set(0, 0.14, -0.05);
    for (const [cx, cz] of [[-0.44, -0.34], [0.44, -0.34], [-0.44, 0.34], [0.44, 0.34]]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.08), crateWoodMat);
      post.position.set(cx, 0.28, cz);
      crate.add(post);
    }
    for (const sy of [0.14, 0.32, 0.5]) {
      for (const sz of [-0.36, 0.36]) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.11, 0.04), crateWoodMat);
        plank.position.set(0, sy, sz);
        crate.add(plank);
      }
      for (const sx of [-0.46, 0.46]) {
        const sidePlank = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.11, 0.74), crateWoodMat);
        sidePlank.position.set(sx, sy, 0);
        crate.add(sidePlank);
      }
    }
    for (const sz of [-0.24, 0, 0.24]) {
      const topSlat = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.05, 0.18), crateWoodMat);
      topSlat.position.set(0, 0.58, sz);
      crate.add(topSlat);
    }
    mg.add(crate);

    // 3) Stuffed blue denim jeans with rolled cuffs & mismatched worn shoes
    const shoeLeatherMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.78 });
    const shoeSneakerMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.75 });
    const shoeSoleMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.85 });

    for (let li = 0; li < 2; li++) {
      const side = li === 0 ? -1 : 1;
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.64, 10), denimMat);
      thigh.rotation.x = Math.PI / 2 - 0.12;
      thigh.rotation.z = side * -0.14;
      thigh.position.set(side * 0.22, 0.86, 0.26);

      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.115, 0.62, 10), denimMat);
      calf.rotation.x = 0.16;
      calf.position.set(side * 0.27, 0.52, 0.57);

      // Rolled denim cuff at ankle
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.135, 0.09, 10), cuffMat);
      cuff.position.set(side * 0.27, 0.25, 0.62);

      // Mismatched worn shoes (left: scuffed brown dress shoe, right: faded red sneaker with white sole)
      const shoeGroup = new THREE.Group();
      shoeGroup.position.set(side * 0.28, 0.14, 0.74);
      shoeGroup.rotation.y = side * 0.22;
      if (li === 0) {
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.36), shoeLeatherMat);
        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8).scale(1, 0.7, 1.1), shoeLeatherMat);
        toe.position.set(0, -0.01, 0.16);
        shoeGroup.add(body, toe);
      } else {
        const upper = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.13, 0.34), shoeSneakerMat);
        const sole = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.05, 0.37), shoeSoleMat);
        sole.position.y = -0.065;
        const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8).scale(1, 0.6, 0.8), shoeSoleMat);
        toeCap.position.set(0, -0.02, 0.16);
        shoeGroup.add(upper, sole, toeCap);
      }
      mg.add(thigh, calf, cuff, shoeGroup);
    }

    // 4) Plaid stuffed flannel shirt torso, rope belt, floppy arms & burlap straw tufts
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.44, 0.96, 12).scale(1.12, 1, 0.78),
      shirtMat,
    );
    torso.position.set(0, 1.38, -0.02);
    torso.rotation.x = -0.08;
    const bellyBulge = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 10, 10).scale(1.12, 0.86, 0.88),
      shirtMat,
    );
    bellyBulge.position.set(0, 1.18, 0.06);
    const ropeBelt = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.032, 6, 16), ropeMat);
    ropeBelt.rotation.x = Math.PI / 2;
    ropeBelt.scale.set(1.12, 0.82, 1);
    ropeBelt.position.set(0, 0.96, 0.0);
    mg.add(torso, bellyBulge, ropeBelt);

    const addStrawTuft = (parent: THREE.Object3D, x: number, y: number, z: number, rx: number, rz: number) => {
      for (let ti = 0; ti < 5; ti++) {
        const straw = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.22, 5), strawTuftMat);
        straw.position.set(x + (ti - 2) * 0.025, y, z + ((ti % 2) - 0.5) * 0.03);
        straw.rotation.x = rx + (ti - 2) * 0.14;
        straw.rotation.z = rz + (ti - 2) * 0.18;
        parent.add(straw);
      }
    };

    // Straw tufts poking out of collar
    addStrawTuft(mg, 0, 1.9, 0.04, 0.2, 0);

    // Stuffed flannel arms flopping forward with straw poking from wrists
    for (const side of [-1, 1]) {
      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.52, 9), shirtMat);
      upperArm.position.set(side * 0.48, 1.54, 0.06);
      upperArm.rotation.z = side * 0.34;
      upperArm.rotation.x = 0.26;
      const foreArm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.46, 9), shirtMat);
      foreArm.position.set(side * 0.52, 1.18, 0.24);
      foreArm.rotation.x = 0.85;
      foreArm.rotation.z = side * -0.18;
      mg.add(upperArm, foreArm);
      addStrawTuft(mg, side * 0.48, 1.02, 0.44, 1.1, side * -0.25);
    }

    // 5) Sculpted expressive papier-mâché mask head + traditional fedora/straw hat
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 2.18, 0.04);
    headGroup.rotation.z = 0.08;
    const maskMat = new THREE.MeshStandardMaterial({
      color: maskTex ? 0xffffff : 0xf3d2b3,
      ...(maskTex ? { map: maskTex } : {}),
      roughness: 0.72,
    });
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 14).scale(0.95, 1.1, 0.96), maskMat);
    // Rotate sphere so texture center (u=0.5) faces +Z toward viewer
    skull.rotation.y = -Math.PI / 2;
    const noseMat = new THREE.MeshStandardMaterial({ color: 0xe6a88a, roughness: 0.75 });
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.16, 8), noseMat);
    nose.rotation.x = Math.PI / 2 + 0.15;
    nose.position.set(0, -0.02, 0.34);
    for (const ex of [-0.32, 0.32]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8).scale(0.5, 1.1, 0.8), noseMat);
      ear.position.set(ex, 0, 0.02);
      headGroup.add(ear);
    }

    // Traditional straw fedora hat (sombrero de paja toquilla)
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0, 0.3, -0.02);
    hatGroup.rotation.z = -0.14;
    hatGroup.rotation.x = -0.08;
    const hatStrawMat = new THREE.MeshStandardMaterial({ color: 0xe7d3a3, roughness: 0.88 });
    const hatRibbonMat = new THREE.MeshStandardMaterial({ color: spec.hatRibbon, roughness: 0.65 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.56, 0.04, 18), hatStrawMat);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.33, 0.28, 14), hatStrawMat);
    crown.position.y = 0.15;
    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.325, 0.335, 0.065, 14), hatRibbonMat);
    ribbon.position.y = 0.06;
    hatGroup.add(brim, crown, ribbon);

    headGroup.add(skull, nose, hatGroup);
    mg.add(headGroup);

    // 6) Leaning cardboard sign ("¡CHAO 2026!")
    const signGroup = new THREE.Group();
    signGroup.position.set(0.76, 0.44, 0.52);
    signGroup.rotation.y = -0.32;
    signGroup.rotation.x = -0.26;
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.6, 0.04),
      new THREE.MeshStandardMaterial({
        color: signTex ? 0xffffff : 0xc49a6c,
        ...(signTex ? { map: signTex } : {}),
        roughness: 0.88,
      }),
    );
    signGroup.add(signBoard);
    mg.add(signGroup);

    // 7) Multi-layered realistic animated fire (hidden until burned)
    const fireGroup = new THREE.Group();
    fireGroup.visible = false;

    const coreFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.46, 1.85, 10),
      new THREE.MeshBasicMaterial({
        color: 0xfef9c3,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    coreFlame.position.set(0, 1.35, 0.08);
    fireGroup.add(coreFlame);

    const midFlames: THREE.Mesh[] = [];
    const midOffsets: [number, number, number, number, number][] = [
      [-0.32, 1.45, 0.2, 0.42, 2.05],
      [0.34, 1.5, 0.16, 0.44, 2.15],
      [0.0, 1.75, -0.18, 0.48, 2.3],
      [0.12, 1.25, 0.36, 0.36, 1.7],
    ];
    for (let i = 0; i < midOffsets.length; i++) {
      const [fx, fy, fz, rad, h] = midOffsets[i];
      const tongue = new THREE.Mesh(
        new THREE.ConeGeometry(rad, h, 8),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xf97316 : 0xfb923c,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      tongue.position.set(fx, fy, fz);
      fireGroup.add(tongue);
      midFlames.push(tongue);
    }

    const outerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(1.12, 2.95, 10),
      new THREE.MeshBasicMaterial({
        color: 0xdc2626,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    outerFlame.position.set(0, 1.68, 0.04);
    fireGroup.add(outerFlame);

    const glowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(1.75, 18),
      new THREE.MeshBasicMaterial({
        color: 0xea580c,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    glowDisc.rotation.x = -Math.PI / 2;
    glowDisc.position.y = 0.23;
    fireGroup.add(glowDisc);

    // Rising ember sparks
    const embers: MonigoteEmber[] = [];
    const emberGeo = new THREE.SphereGeometry(0.045, 5, 5);
    const emberMatA = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const emberMatB = new THREE.MeshBasicMaterial({ color: 0xfb923c });
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const radius = 0.22 + (i % 4) * 0.18;
      const emberMesh = new THREE.Mesh(emberGeo, i % 2 === 0 ? emberMatA : emberMatB);
      emberMesh.position.set(Math.cos(ang) * radius, 0.5 + (i / 14) * 2.8, Math.sin(ang) * radius);
      fireGroup.add(emberMesh);
      embers.push({
        mesh: emberMesh,
        baseX: Math.cos(ang) * radius,
        baseZ: Math.sin(ang) * radius,
        phase: (i / 14) * Math.PI * 2,
        speed: 0.85 + (i % 3) * 0.35,
        radius: 0.12 + (i % 3) * 0.07,
      });
    }

    mg.add(markDynamic(fireGroup));
    batchStaticMeshes(mg);

    return {
      id: spec.id,
      x: spec.x,
      z: spec.z,
      burned: false,
      mesh: mg,
      fireGroup,
      coreFlame,
      midFlames,
      outerFlame,
      glowDisc,
      embers,
    };
  }

  private buildChiva(): THREE.Group {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.2, 6.2), new THREE.MeshLambertMaterial({ color: 0xdc2626 }));
    base.position.y = 1.05;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.25, 6.4), new THREE.MeshLambertMaterial({ color: 0xfacc15 }));
    roof.position.y = 2.65;
    const band = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.35, 6.1), new THREE.MeshLambertMaterial({ color: 0x1d4ed8 }));
    band.position.y = 0.65;
    g.add(base, roof, band);
    const pillarMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    for (const sx of [-1.05, 1.05]) {
      for (const sz of [-2.6, 0, 2.6]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.2, 0.12), pillarMat);
        p.position.set(sx, 2.05, sz);
        g.add(p);
      }
    }
    const colors = [0xfacc15, 0x38bdf8, 0xec4899, 0x22c55e];
    for (let i = 0; i < 6; i++) {
      const lm = new THREE.MeshBasicMaterial({ color: colors[i % colors.length] });
      this.chivaLights.push(lm);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), lm);
      bulb.position.set(i % 2 === 0 ? -1.18 : 1.18, 2.75, -2.2 + i * 0.9);
      g.add(bulb);
    }
    return g;
  }

  private buildTrain(): THREE.Group {
    const g = new THREE.Group();
    const engine = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 7.0), new THREE.MeshLambertMaterial({ color: 0x1c1917 }));
    engine.position.set(0, 1.5, 3.6);
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 1.4, 8), new THREE.MeshLambertMaterial({ color: 0xdc2626 }));
    stack.position.set(0, 3.1, 5.8);
    const coach = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.1, 7.6), new THREE.MeshLambertMaterial({ color: 0x991b1b }));
    coach.position.set(0, 1.45, -4.4);
    const coachRoof = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.22, 7.8), new THREE.MeshLambertMaterial({ color: 0xfacc15 }));
    coachRoof.position.set(0, 2.58, -4.4);
    g.add(engine, stack, coach, coachRoof);
    return g;
  }

  isNearEquator(px: number, pz: number): boolean {
    return Math.hypot(px - this.equatorPos.x, pz - this.equatorPos.z) < 15;
  }

  /**
   * Returns a rooftop height if the player jumps on top of the moving Andean Train or Chiva!
   */
  ridePlatformDelta(px: number, py: number, pz: number): { dx: number; dz: number; y: number } | null {
    if (Math.hypot(px - this.trainX, pz - this.trainZ) < 5.5 && py >= this.trainY + 1.8) {
      return { dx: Math.sin(this.trainYaw) * 9.5, dz: Math.cos(this.trainYaw) * 9.5, y: this.trainY + 2.7 };
    }
    if (Math.hypot(px - this.chivaX, pz - this.chivaZ) < 3.4 && py >= this.chivaY + 1.8) {
      return { dx: Math.sin(this.chivaYaw) * 6.2, dz: Math.cos(this.chivaYaw) * 6.2, y: this.chivaY + 2.78 };
    }
    return null;
  }

  findPrompt(px: number, pz: number): AttractionPrompt | null {
    if (Math.hypot(px - this.chivaX, pz - this.chivaZ) < 5.5) {
      return { id: 'chiva', label: 'Subir a la Chiva Fiestera', kind: 'chiva' };
    }
    if (Math.hypot(px - this.equatorPos.x, pz - this.equatorPos.z) < 4.5) {
      return { id: 'equator', label: 'Reto Huevo en el Clavo (0°0\'0")', kind: 'equator_egg' };
    }
    if (Math.hypot(px - this.swingPos.x, pz - this.swingPos.z) < 4.5) {
      return { id: 'swing', label: 'Columpio del Fin del Mundo', kind: 'swing' };
    }
    for (const ramp of GLIDER_RAMPS) {
      if (Math.hypot(px - ramp.x, pz - ramp.z) < 5.0) {
        return { id: ramp.name, label: `Volar en Poncho-Ala (${ramp.name})`, kind: 'glider' };
      }
    }
    if (Math.hypot(px - this.marketPos.x, pz - this.marketPos.z) < 4.8) {
      return { id: 'market', label: 'Regatear «¿Y la Yapa?»', kind: 'market' };
    }
    for (const m of this.monigotes) {
      if (!m.burned && Math.hypot(px - m.x, pz - m.z) < 4.5) {
        return { id: m.id, label: 'Quemar Año Viejo (+$100)', kind: 'monigote' };
      }
    }
    return null;
  }

  burnMonigote(id: string): boolean {
    const m = this.monigotes.find((item) => item.id === id && !item.burned);
    if (!m) return false;
    m.burned = true;
    m.fireGroup.visible = true;
    return true;
  }

  resetMonigotes(): void {
    for (const m of this.monigotes) {
      m.burned = false;
      m.fireGroup.visible = false;
    }
  }

  update(
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    playerVx: number,
    playerVz: number,
    onGoalScored?: () => void,
  ): void {
    if (dt <= 0) return;

    // 1) Move Chiva Fiestera along Quito Centro loop
    const [cx0, cz0] = CHIVA_LOOP[this.chivaSeg];
    const [cx1, cz1] = CHIVA_LOOP[(this.chivaSeg + 1) % CHIVA_LOOP.length];
    const cLen = Math.hypot(cx1 - cx0, cz1 - cz0) || 1;
    this.chivaT += (6.2 * dt) / cLen;
    if (this.chivaT >= 1) {
      this.chivaT = 0;
      this.chivaSeg = (this.chivaSeg + 1) % (CHIVA_LOOP.length - 1);
    }
    this.chivaX = cx0 + (cx1 - cx0) * this.chivaT;
    this.chivaZ = cz0 + (cz1 - cz0) * this.chivaT;
    this.chivaY = this.groundY(this.chivaX, this.chivaZ);
    this.chivaYaw = Math.atan2(cx1 - cx0, cz1 - cz0);
    this.chiva.position.set(this.chivaX, this.chivaY, this.chivaZ);
    this.chiva.rotation.y = this.chivaYaw;
    const blink = Math.floor(elapsed * 5);
    const palette = [0xfacc15, 0x38bdf8, 0xec4899, 0x22c55e];
    for (let i = 0; i < this.chivaLights.length; i++) {
      this.chivaLights[i].color.setHex(palette[(i + blink) % palette.length]);
    }

    // 2) Move Andean Steam Train along Sierra track
    const tNext = Math.max(0, Math.min(TRAIN_TRACK.length - 1, this.trainSeg + this.trainDir));
    const [tx0, tz0] = TRAIN_TRACK[this.trainSeg];
    const [tx1, tz1] = TRAIN_TRACK[tNext];
    const tLen = Math.hypot(tx1 - tx0, tz1 - tz0) || 1;
    this.trainT += (9.5 * dt) / tLen;
    if (this.trainT >= 1) {
      this.trainT = 0;
      this.trainSeg = tNext;
      if (this.trainSeg === TRAIN_TRACK.length - 1) this.trainDir = -1;
      else if (this.trainSeg === 0) this.trainDir = 1;
    }
    this.trainX = tx0 + (tx1 - tx0) * this.trainT;
    this.trainZ = tz0 + (tz1 - tz0) * this.trainT;
    this.trainY = this.groundY(this.trainX, this.trainZ);
    this.trainYaw = Math.atan2(tx1 - tx0, tz1 - tz0);
    this.train.position.set(this.trainX, this.trainY, this.trainZ);
    this.train.rotation.y = this.trainYaw;

    // 3) Animate Baños swing
    this.swingPivot.rotation.x = Math.sin(elapsed * 1.9) * 0.58;

    // 4) Animate burning Año Viejo flames & Peña Discoteca lights
    this.discoBeams.rotation.y = elapsed * 1.4;
    const discoPalette = [0xec4899, 0x38bdf8, 0xfacc15, 0xa855f7];
    this.discoFloorMat.color.setHex(discoPalette[Math.floor(elapsed * 2.5) % discoPalette.length]);
    for (const m of this.monigotes) {
      if (m.burned) {
        const coreS = 0.88 + Math.sin(elapsed * 15.5) * 0.18;
        m.coreFlame.scale.set(coreS, 0.95 + Math.cos(elapsed * 13.0) * 0.22, coreS);
        for (let fi = 0; fi < m.midFlames.length; fi++) {
          const mf = m.midFlames[fi];
          const sx = 0.82 + Math.sin(elapsed * (11 + fi * 1.9) + fi) * 0.24;
          const sy = 0.88 + Math.cos(elapsed * (9.5 + fi * 1.4) + fi * 1.7) * 0.26;
          mf.scale.set(sx, sy, sx);
          mf.rotation.z = Math.sin(elapsed * 7.5 + fi * 1.5) * 0.16;
        }
        const outerS = 0.92 + Math.sin(elapsed * 8.5) * 0.14;
        m.outerFlame.scale.set(outerS, 0.96 + Math.cos(elapsed * 7.2) * 0.18, outerS);
        const glowS = 0.9 + Math.sin(elapsed * 12) * 0.12;
        m.glowDisc.scale.setScalar(glowS);
        for (const e of m.embers) {
          const cycle = ((elapsed * e.speed + e.phase) % 2.8) / 2.8;
          e.mesh.position.y = 0.45 + cycle * 3.1;
          e.mesh.position.x = e.baseX + Math.sin(elapsed * 5.2 + e.phase) * e.radius;
          e.mesh.position.z = e.baseZ + Math.cos(elapsed * 4.8 + e.phase) * e.radius;
          e.mesh.scale.setScalar(Math.max(0.15, 1.15 - cycle));
        }
      }
    }

    // 5) Spontaneous street soccer ("Cascarita") physics
    this.goalCooldown = Math.max(0, this.goalCooldown - dt);
    const distBall = Math.hypot(playerX - this.ballPos.x, playerZ - this.ballPos.z);
    if (distBall < 1.15) {
      const dx = this.ballPos.x - playerX;
      const dz = this.ballPos.z - playerZ;
      const d = Math.hypot(dx, dz) || 1;
      const kick = Math.max(7, Math.hypot(playerVx, playerVz) * 1.8);
      this.ballVel.set((dx / d) * kick, (dz / d) * kick);
    }
    this.ballPos.x += this.ballVel.x * dt;
    this.ballPos.z += this.ballVel.y * dt;
    this.ballVel.multiplyScalar(Math.exp(-2.6 * dt));
    this.ballPos.y = this.groundY(this.ballPos.x, this.ballPos.z) + 0.32;
    this.soccerBall.position.copy(this.ballPos);

    // Goal check
    if (
      this.goalCooldown <= 0 &&
      Math.abs(this.ballPos.x - this.goalPos.x) < 2.5 &&
      Math.abs(this.ballPos.z - this.goalPos.z) < 1.4
    ) {
      this.goalCooldown = 4.0;
      this.ballPos.set(90, this.groundY(90, -310) + 0.32, -310);
      this.ballVel.set(0, 0);
      onGoalScored?.();
    }
    // Reset if kicked far away
    if (Math.hypot(this.ballPos.x - 90, this.ballPos.z + 310) > 28) {
      this.ballPos.set(90, this.groundY(90, -310) + 0.32, -310);
      this.ballVel.set(0, 0);
    }
  }

  dispose(): void {
    for (const tex of this.textures) tex.dispose();
    this.textures = [];
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        geos.add(m.geometry);
        if (Array.isArray(m.material)) m.material.forEach((mat) => mats.add(mat));
        else mats.add(m.material);
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    this.group.removeFromParent();
  }
}
