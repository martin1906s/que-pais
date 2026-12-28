import * as THREE from 'three';

export type EcuadorEventKind = 'none' | 'carnaval' | 'apagon' | 'ano_viejo';

export interface AttractionPrompt {
  id: string;
  label: string;
  kind: 'chiva' | 'equator_egg' | 'swing' | 'glider' | 'monigote' | 'market' | 'soccer';
}

interface MonigoteSpot {
  id: string;
  x: number;
  z: number;
  burned: boolean;
  mesh: THREE.Group;
  flame: THREE.Mesh;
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

    // 8) Monigotes de Año Viejo (Quito & Guayaquil)
    for (const [id, mx, mz] of [
      ['monigote_quito', -12, 12],
      ['monigote_gye', -630, 960],
      ['monigote_cuenca', -32, 1278],
    ] as const) {
      const my = groundY(mx, mz);
      const mg = new THREE.Group();
      mg.position.set(mx, my, mz);
      const torso = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.6, 0.7), new THREE.MeshLambertMaterial({ color: 0xf97316 }));
      torso.position.y = 1.5;
      const legs = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.0, 0.6), new THREE.MeshLambertMaterial({ color: 0x1e3a8a }));
      legs.position.y = 0.5;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), new THREE.MeshLambertMaterial({ color: 0xfde68a }));
      head.position.y = 2.75;
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.95, 2.4, 8),
        new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.78 }),
      );
      flame.position.y = 1.8;
      flame.visible = false;
      mg.add(legs, torso, head, flame);
      this.group.add(mg);
      this.monigotes.push({ id, x: mx, z: mz, burned: false, mesh: mg, flame });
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
    m.flame.visible = true;
    return true;
  }

  resetMonigotes(): void {
    for (const m of this.monigotes) {
      m.burned = false;
      m.flame.visible = false;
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
        const s = 0.85 + Math.sin(elapsed * 12) * 0.25;
        m.flame.scale.set(s, 1 + Math.cos(elapsed * 10) * 0.2, s);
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
