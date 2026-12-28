import * as THREE from 'three';

export interface CheatFlags {
  lunarGravity: boolean;
  crazyTraffic: boolean;
  superLaunch: boolean;
  partyMode: boolean;
}

export interface ViralState {
  views: number;
  live: boolean;
  comment: string;
  commentUser: string;
}

export interface ChaosPrompt {
  id: string;
  label: string;
  kind: 'billboard' | 'cantuna';
}

export interface MegaRamp {
  name: string;
  x: number;
  z: number;
  yaw: number;
}

export const MEGA_RAMPS: readonly MegaRamp[] = [
  { name: 'Bajada de Quito', x: -90, z: -90, yaw: 0 },
  { name: 'Malecón de Guayaquil', x: -695, z: 920, yaw: 0 },
  { name: 'Puente a Galápagos', x: -1020, z: 300, yaw: -Math.PI / 2 },
  { name: 'Panamericana Sur', x: 110, z: 480, yaw: 0 },
];

export const SECRET_CODES: Record<string, { name: string; description: string }> = {
  '5931': { name: 'Gravedad Lunar', description: 'Saltos y choques en gravedad baja' },
  '5932': { name: 'Tráfico Loco', description: 'Taxis y buses a velocidad extrema' },
  '5933': { name: 'Súper Empuje', description: 'Impulso explosivo al saltar o chocar' },
  '5934': { name: 'Fiesta Total', description: 'Todos los vecinos bailan contigo' },
  '5935': { name: 'Alerta Cotopaxi', description: 'Activa temblor y lluvia de rocas volcánicas' },
  '5930': { name: 'Modo Normal', description: 'Desactiva todos los códigos secretos' },
};

const VIRAL_COMMENTS: readonly [string, string][] = [
  ['@chulla_uio', 'OE QUÉ HACE ESE LOCO EN EL PANECILLO JAJAJA'],
  ['@pana_gye', 'YA SALIÓ EN LAS NOTICIAS DEL MEDIODÍA'],
  ['@cuenca_vibes', 'SOLO EN ECUADOR PASA ESTO, QUÉ BESTIA'],
  ['@la_veci_ec', 'MÁNDENLE AL CHAPA PERO YA MISMO'],
  ['@dj_sanjuanito', 'RESPETO TOTAL, QUÉ NIVEL DE LOCURA'],
  ['@galapagos_live', 'EL MEJOR VIDEO DEL AÑO EN TODO EL PAÍS'],
  ['@taxi_amarillo', 'CUIDADO ME RAYAS EL TAXI PANA'],
  ['@banos_extreme', 'ESE SALTO FUE DIRECTO AL CÓNDOR DE ORO'],
];

interface MeteorRock {
  x: number;
  y: number;
  z: number;
  vy: number;
  active: boolean;
}

interface BillboardSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  yaw: number;
  canvas: HTMLCanvasElement | null;
  texture: THREE.CanvasTexture | null;
  hijackedBy: string | null;
}

/**
 * 7 viral, 100% Ecuadorian open-world chaos & spectacle systems:
 * 1. Secret phone codes (5931..5935)
 * 2. Live EcuTok Viral feed (views + comments)
 * 3. Cotopaxi Eruption / Earthquake live disaster with falling lava rocks
 * 4. Midnight Ecuadorian Legends (La Dama Tapada, Cantuña, Diablo de Píllaro)
 * 5. Mega-Ramps with cinematic slow-motion launch triggers
 * 6. Spontaneous Street Dance Duel ring
 * 7. Hijackable Giant City LED Billboards displaying the player's name
 */
export class OpenWorldChaos {
  readonly group = new THREE.Group();

  readonly cheats: CheatFlags = {
    lunarGravity: false,
    crazyTraffic: false,
    superLaunch: false,
    partyMode: false,
  };

  // EcuTok Viral state
  private viralViews = 0;
  private viralTimer = 0;
  private commentTimer = 0;
  private commentIdx = 0;

  // Cotopaxi Eruption / Earthquake
  public disasterTimer = 0;
  private meteors: MeteorRock[] = [];
  private meteorMesh: THREE.InstancedMesh;
  private meteorDummy = new THREE.Object3D();

  // Midnight Legends
  private damaGroup: THREE.Group;
  private damaX = -680;
  private damaZ = 955;
  private damaCooldown = 0;
  private cantunaPos = { x: 10, z: -12 };
  private cantunaGroup: THREE.Group;

  // Dance Duel Ring
  private danceRing: THREE.Mesh;
  private danceRingTimer = 0;

  // Giant City Billboards
  private billboards: BillboardSpec[] = [];

  // Mega-Ramp cooldown
  private rampCooldown = 0;

  private groundY: (x: number, z: number) => number;

  constructor(groundY: (x: number, z: number) => number) {
    this.groundY = groundY;
    this.group.name = 'OpenWorldChaos';

    // 1) Falling volcanic rocks for Cotopaxi Eruption (single InstancedMesh)
    const rockGeo = new THREE.DodecahedronGeometry(1.1, 0);
    const rockMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    this.meteorMesh = new THREE.InstancedMesh(rockGeo, rockMat, 14);
    this.meteorMesh.frustumCulled = false;
    this.meteorMesh.visible = false;
    for (let i = 0; i < 14; i++) {
      this.meteors.push({ x: 0, y: -50, z: 0, vy: -22, active: false });
    }
    this.group.add(this.meteorMesh);

    // 2) Mega-Ramps across Ecuador
    const rampMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const neonMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    for (const ramp of MEGA_RAMPS) {
      const ry = groundY(ramp.x, ramp.z);
      const rg = new THREE.Group();
      rg.position.set(ramp.x, ry, ramp.z);
      rg.rotation.y = ramp.yaw;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.35, 11.5), rampMat);
      deck.position.set(0, 1.9, 0);
      deck.rotation.x = -0.34;
      const railL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.3, 11.5), neonMat);
      railL.position.set(-2.6, 2.15, 0);
      railL.rotation.x = -0.34;
      const railR = railL.clone();
      railR.position.x = 2.6;
      rg.add(deck, railL, railR);
      this.group.add(rg);
    }

    // 3) Midnight Legends: La Dama Tapada & Cantuña
    this.damaGroup = new THREE.Group();
    const cloak = new THREE.Mesh(
      new THREE.ConeGeometry(0.65, 2.2, 8),
      new THREE.MeshBasicMaterial({ color: 0x0f172a }),
    );
    cloak.position.y = 1.1;
    const veil = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7 }),
    );
    veil.position.y = 2.15;
    this.damaGroup.add(cloak, veil);
    this.damaGroup.visible = false;
    this.group.add(this.damaGroup);

    this.cantunaGroup = new THREE.Group();
    const stone = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.7, 0.9),
      new THREE.MeshLambertMaterial({ color: 0x78716c }),
    );
    stone.position.y = 0.35;
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.5, 16),
      new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide }),
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.08;
    this.cantunaGroup.add(stone, aura);
    this.cantunaGroup.position.set(this.cantunaPos.x, groundY(this.cantunaPos.x, this.cantunaPos.z), this.cantunaPos.z);
    this.cantunaGroup.visible = false;
    this.group.add(this.cantunaGroup);

    // 4) Spontaneous Dance Duel Ring
    this.danceRing = new THREE.Mesh(
      new THREE.RingGeometry(3.6, 4.2, 24),
      new THREE.MeshBasicMaterial({ color: 0xec4899, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    );
    this.danceRing.rotation.x = -Math.PI / 2;
    this.danceRing.visible = false;
    this.group.add(this.danceRing);

    // 5) Giant Hijackable City LED Billboards (Quito & Guayaquil)
    this.buildBillboard('billboard_quito', 'Pantalla Plaza Grande', 0, -24, 0);
    this.buildBillboard('billboard_gye', 'Pantalla Malecón GYE', -736, 945, Math.PI / 4);
  }

  private buildBillboard(id: string, name: string, x: number, z: number, yaw: number): void {
    const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    if (canvas) {
      canvas.width = 512;
      canvas.height = 192;
    }
    const texture = canvas ? new THREE.CanvasTexture(canvas) : null;
    if (texture) texture.colorSpace = THREE.SRGBColorSpace;

    const spec: BillboardSpec = { id, name, x, z, yaw, canvas, texture, hijackedBy: null };
    this.drawBillboard(spec, 'ECUADOR 3D', 'PLAZA EN VIVO · RADIO 98.5 FM', '#facc15');
    this.billboards.push(spec);

    const y = this.groundY(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    for (const sx of [-4.2, 4.2]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 10, 8), poleMat);
      pole.position.set(sx, 5, 0);
      g.add(pole);
    }
    const frame = new THREE.Mesh(new THREE.BoxGeometry(10.8, 4.2, 0.45), poleMat);
    frame.position.set(0, 10.6, 0);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(10.2, 3.7),
      new THREE.MeshBasicMaterial({ map: texture ?? undefined, color: texture ? 0xffffff : 0x0f172a, side: THREE.DoubleSide }),
    );
    screen.position.set(0, 10.6, 0.25);
    g.add(frame, screen);
    this.group.add(g);
  }

  private drawBillboard(spec: BillboardSpec, headline: string, sub: string, accent: string): void {
    const ctx = spec.canvas?.getContext('2d');
    if (!ctx || !spec.texture) return;
    ctx.fillStyle = '#090d1a';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 176);
    ctx.fillStyle = accent;
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(headline.slice(0, 22), 256, 76);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText(sub.slice(0, 36), 256, 134);
    spec.texture.needsUpdate = true;
  }

  /** Apply a secret Ecuadorian phone code (5930..5935). */
  applySecretCode(code: string): { ok: boolean; title: string } {
    const clean = code.replace(/\D/g, '');
    if (clean === '5931') {
      this.cheats.lunarGravity = !this.cheats.lunarGravity;
      return { ok: true, title: this.cheats.lunarGravity ? 'GRAVEDAD LUNAR ACTIVADA' : 'GRAVEDAD NORMAL' };
    }
    if (clean === '5932') {
      this.cheats.crazyTraffic = !this.cheats.crazyTraffic;
      return { ok: true, title: this.cheats.crazyTraffic ? 'TRÁFICO LOCO ACTIVADO' : 'TRÁFICO NORMAL' };
    }
    if (clean === '5933') {
      this.cheats.superLaunch = !this.cheats.superLaunch;
      return { ok: true, title: this.cheats.superLaunch ? 'SÚPER EMPUJE ACTIVADO' : 'EMPUJE NORMAL' };
    }
    if (clean === '5934') {
      this.cheats.partyMode = !this.cheats.partyMode;
      return { ok: true, title: this.cheats.partyMode ? 'FIESTA TOTAL EN ECUADOR' : 'FIESTA TERMINADA' };
    }
    if (clean === '5935') {
      this.triggerDisaster();
      return { ok: true, title: 'ALERTA SÍSMICA · ERUPCIÓN DEL COTOPAXI' };
    }
    if (clean === '5930') {
      this.cheats.lunarGravity = false;
      this.cheats.crazyTraffic = false;
      this.cheats.superLaunch = false;
      this.cheats.partyMode = false;
      this.disasterTimer = 0;
      this.meteorMesh.visible = false;
      return { ok: true, title: 'CÓDIGOS DESACTIVADOS' };
    }
    return { ok: false, title: 'CÓDIGO NO RECONOCIDO (PRUEBA 5931–5935)' };
  }

  triggerDisaster(durationSec = 36): void {
    this.disasterTimer = durationSec;
    this.meteorMesh.visible = true;
    this.addViralViews(14500);
  }

  addViralViews(delta: number): void {
    this.viralViews += Math.max(0, Math.round(delta));
    this.viralTimer = 11;
    this.commentIdx = (this.commentIdx + 1) % VIRAL_COMMENTS.length;
  }

  getViralState(): ViralState {
    const [commentUser, comment] = VIRAL_COMMENTS[this.commentIdx];
    return {
      views: this.viralViews,
      live: this.viralTimer > 0,
      comment,
      commentUser,
    };
  }

  startDanceDuel(px: number, py: number, pz: number): void {
    this.danceRing.position.set(px, py + 0.14, pz);
    this.danceRing.visible = true;
    this.danceRingTimer = 4.5;
    this.addViralViews(4200);
  }

  hijackBillboard(id: string, playerName: string): boolean {
    const spec = this.billboards.find((b) => b.id === id);
    if (!spec) return false;
    const label = (playerName.trim() || 'EL CHULLA').toUpperCase();
    spec.hijackedBy = label;
    this.drawBillboard(spec, `${label} MANDA`, 'PANTALLA TOMADA EN VIVO · ECUADOR 3D', '#38bdf8');
    this.addViralViews(22000);
    return true;
  }

  findPrompt(px: number, pz: number, hour: number): ChaosPrompt | null {
    for (const b of this.billboards) {
      if (Math.hypot(px - b.x, pz - b.z) < 10) {
        return { id: b.id, label: `Tomar ${b.name}`, kind: 'billboard' };
      }
    }
    const isMidnight = hour >= 0 && hour <= 3.5;
    if (isMidnight && Math.hypot(px - this.cantunaPos.x, pz - this.cantunaPos.z) < 5.5) {
      return { id: 'cantuna', label: 'Trato de Cantuña (+$85)', kind: 'cantuna' };
    }
    return null;
  }

  /** Checks if a driving vehicle just hit a Mega-Ramp -> triggers slow-motion stunt! */
  checkMegaRamp(px: number, pz: number, speedMps: number): MegaRamp | null {
    if (this.rampCooldown > 0 || speedMps < 11) return null;
    for (const ramp of MEGA_RAMPS) {
      if (Math.hypot(px - ramp.x, pz - ramp.z) < 5.5) {
        this.rampCooldown = 4.5;
        this.addViralViews(9800);
        return ramp;
      }
    }
    return null;
  }

  update(
    dt: number,
    elapsed: number,
    px: number,
    pz: number,
    hour: number,
    callbacks: {
      onDamaScare?: () => void;
      onDisasterSurvive?: () => void;
    } = {},
  ): void {
    if (dt <= 0) return;
    this.rampCooldown = Math.max(0, this.rampCooldown - dt);
    this.damaCooldown = Math.max(0, this.damaCooldown - dt);

    // EcuTok live timer & comment rotation
    if (this.viralTimer > 0) {
      this.viralTimer = Math.max(0, this.viralTimer - dt);
      this.commentTimer -= dt;
      if (this.commentTimer <= 0) {
        this.commentTimer = 2.6;
        this.commentIdx = (this.commentIdx + 1) % VIRAL_COMMENTS.length;
        this.viralViews += 120 + Math.floor(Math.random() * 260);
      }
    }

    // Dance Duel ring pulse
    if (this.danceRingTimer > 0) {
      this.danceRingTimer -= dt;
      const s = 1 + Math.sin(elapsed * 10) * 0.08;
      this.danceRing.scale.set(s, s, 1);
      if (this.danceRingTimer <= 0) this.danceRing.visible = false;
    }

    // Midnight Legends (00:00..03:30)
    const isMidnight = hour >= 0 && hour <= 3.5;
    this.cantunaGroup.visible = isMidnight;
    this.damaGroup.visible = isMidnight && this.damaCooldown <= 0;
    if (this.damaGroup.visible) {
      // Position La Dama Tapada drifting slowly in the fog near the player's city
      const dist = Math.hypot(px - this.damaX, pz - this.damaZ);
      if (dist > 70) {
        this.damaX = px + 24;
        this.damaZ = pz + 18;
      }
      const dy = this.groundY(this.damaX, this.damaZ);
      this.damaGroup.position.set(this.damaX, dy + Math.sin(elapsed * 2.5) * 0.15, this.damaZ);
      this.damaGroup.rotation.y = Math.atan2(px - this.damaX, pz - this.damaZ);
      if (dist < 4.5) {
        this.damaCooldown = 25;
        this.damaGroup.visible = false;
        this.addViralViews(11000);
        callbacks.onDamaScare?.();
      }
    }

    // Cotopaxi Eruption / Earthquake falling lava rocks
    if (this.disasterTimer > 0) {
      this.disasterTimer -= dt;
      if (this.disasterTimer <= 0) {
        this.meteorMesh.visible = false;
        callbacks.onDisasterSurvive?.();
      } else {
        for (let i = 0; i < this.meteors.length; i++) {
          const m = this.meteors[i];
          if (!m.active || m.y < this.groundY(m.x, m.z) - 2) {
            m.x = px + (Math.random() - 0.5) * 80;
            m.z = pz + (Math.random() - 0.5) * 80;
            m.y = 45 + Math.random() * 45;
            m.vy = -(22 + Math.random() * 14);
            m.active = true;
          } else {
            m.y += m.vy * dt;
          }
          this.meteorDummy.position.set(m.x, m.y, m.z);
          this.meteorDummy.rotation.set(elapsed * 2 + i, elapsed * 3, 0);
          this.meteorDummy.scale.setScalar(0.8 + (i % 3) * 0.35);
          this.meteorDummy.updateMatrix();
          this.meteorMesh.setMatrixAt(i, this.meteorDummy.matrix);
        }
        this.meteorMesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  dispose(): void {
    for (const b of this.billboards) b.texture?.dispose();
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
