import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const HD_EXTRAS_GLB_URL = new URL('../../assets/models/pack_ecuador_hd_extras.glb', import.meta.url).href;

export interface HistoricalPlaque {
  id: string;
  title: string;
  subtitle: string;
  fact: string;
  x: number;
  z: number;
}

/**
 * Curated, politically neutral, license-safe educational facts placed near iconic
 * Ecuadorian structures & transit hubs across the entire Open World (uncluttered:
 * only 1 prompt appears when walking right beside a point of interest).
 */
export const HISTORICAL_PLAQUES: readonly HistoricalPlaque[] = [
  {
    id: 'lore_cuadro_taller',
    title: 'El Muralismo y la Casa frente a la Basílica',
    subtitle: 'Arte Ecuatoriano · Siglo XX',
    fact: 'Las casas-taller del centro histórico quiteño reunieron a pintores, escultores y músicos que retrataron la identidad andina y la historia social del Ecuador mediante trazos expresivos y colores de la tierra.',
    x: 158,
    z: -10,
  },
  {
    id: 'lore_carondelet',
    title: 'Palacio de Carondelet y Plaza Grande',
    subtitle: 'Centro Histórico de Quito · Patrimonio UNESCO',
    fact: 'Conocido desde la época colonial como la Casa de la Real Audiencia, su fachada neoclásica con columnata y balcón corrido fue impulsada a inicios del siglo XIX y preside el corazón cívico de Quito.',
    x: 0,
    z: -14,
  },
  {
    id: 'lore_basilica',
    title: 'Basílica del Voto Nacional',
    subtitle: 'Arquitectura Neogótica · Quito',
    fact: 'Es la iglesia neogótica más grande de Sudamérica. En lugar de gárgolas medievales tradicionales, sus muros están adornados con fauna nativa ecuatoriana: iguanas, tortugas de Galápagos, armadillos y cóndores.',
    x: 160,
    z: -48,
  },
  {
    id: 'lore_panecillo',
    title: 'Virgen del Panecillo',
    subtitle: 'Escultura Monumental · 41 metros',
    fact: 'Compuesta por más de 7.000 piezas de aluminio ensambladas sobre la loma de Yavirac, está inspirada en la Virgen Apocalíptica alada de Bernardo de Legarda, obra cumbre de la Escuela Quiteña.',
    x: 0,
    z: 248,
  },
  {
    id: 'lore_mitad_mundo',
    title: 'Mitad del Mundo · Paralelo 0°',
    subtitle: 'Misión Geodésica · 1736',
    fact: 'Conmemora la expedición científica franco-española que midió un arco de meridiano terrestre en el siglo XVIII para confirmar la forma achatada del planeta y definir el sistema métrico.',
    x: 20,
    z: -592,
  },
  {
    id: 'lore_cuenca',
    title: 'Catedral Nueva de Cuenca',
    subtitle: 'Parque Calderón · Azuay',
    fact: 'Iniciada en 1885 y culminada casi un siglo después, destaca por sus tres grandes cúpulas revestidas de cerámica vidriada azul y blanca traída especialmente desde Checoslovaquia.',
    x: -40,
    z: 1248,
  },
  {
    id: 'lore_las_penas',
    title: 'Barrio Las Peñas y Cerro Santa Ana',
    subtitle: 'Guayaquil · Costa Ecuatoriana',
    fact: 'Es el barrio más antiguo de Guayaquil, famoso por sus casas de madera de colores vivos, galerías de arte y los 444 escalones numerados que conducen hasta el faro con vista al río Guayas.',
    x: -700,
    z: 810,
  },
  {
    id: 'lore_quilotoa',
    title: 'Laguna del Quilotoa',
    subtitle: 'Cotopaxi · Caldera Volcánica',
    fact: 'Formada hace unos 800 años tras una erupción volcánica, su cráter de 3 kilómetros de diámetro alberga agua mineral cuyo color varía entre verde esmeralda y azul turquesa según la luz del sol.',
    x: -230,
    z: 632,
  },
  {
    id: 'lore_casa_arbol',
    title: 'Casa del Árbol · Baños de Agua Santa',
    subtitle: 'Tungurahua · Mirador Andino',
    fact: 'Construida originalmente como estación comunitaria de observación sísmica del volcán Tungurahua, se volvió un ícono mundial por su columpio suspendido sobre el cañón andino.',
    x: 220,
    z: 932,
  },
  {
    id: 'lore_chimbacalle',
    title: 'Estación de Chimbacalle',
    subtitle: 'Ferrocarril Transandino · 1908',
    fact: 'La llegada del tren a Chimbacalle unió por primera vez la Costa con la Sierra a través de los Andes, incluyendo el célebre zigzag de ingeniería de la Nariz del Diablo.',
    x: 150,
    z: 234,
  },
  {
    id: 'lore_galapagos',
    title: 'Archipiélago de Galápagos',
    subtitle: 'Patrimonio Natural de la Humanidad · 1978',
    fact: 'Sus islas volcánicas albergan especies únicas como tortugas gigantes, iguanas marinas y piqueros de patas azules que inspiraron los estudios modernos sobre evolución biológica.',
    x: -1442,
    z: 300,
  },
  {
    id: 'lore_amazonia',
    title: 'Amazonía Ecuatoriana',
    subtitle: 'Oriente · Biodiversidad Mundial',
    fact: 'El bosque húmedo tropical del Oriente concentra miles de especies de flora, aves y ríos navegables, además de culturas ancestrales que preservan conocimientos milenarios sobre la selva.',
    x: 640,
    z: -120,
  },
  {
    id: 'lore_metro',
    title: 'Metro de Quito · Línea 1',
    subtitle: 'Transporte Subterráneo · 22 km',
    fact: 'Inaugurado en 2023, es el primer sistema de metro subterráneo del Ecuador. Sus 15 estaciones conectan Quitumbe con El Labrador en apenas 34 minutos bajo la ciudad.',
    x: -18,
    z: 18,
  },
  {
    id: 'lore_trolebus',
    title: 'Corredor Central Trolebús',
    subtitle: 'Movilidad Eléctrica · Desde 1995',
    fact: 'Quito fue pionera en Latinoamérica al implementar un corredor exclusivo de trolebuses eléctricos articulados, reduciendo emisiones a lo largo del eje sur-norte capitalino.',
    x: -8,
    z: 34,
  },
];

// Seated directly on the front stone step of the EXISTING Plaza Grande Monument (MONUMENT = { x: 0, z: 11.5 }, step radius ~3.0m, height 0.56m)
export const CODERS_MONUMENT_POS = { x: 0, z: 8.85 } as const;

interface CoderRig {
  root: THREE.Group;
  head: THREE.Group;
  laptopPivot: THREE.Group;
  screenMat: THREE.MeshBasicMaterial;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
}

/**
 * 1. Curated Historical Info Plaques across Ecuador (subtle glowing ground ring, zero clutter)
 * 2. Easter Egg on the Carondelet Plaza Monument: 3 seated programmers with laptops on their laps
 *    (Left: muscular, Center: rock aura, Right: copper-red & black dyed hair).
 *    Pressing "Ver" makes all 3 look up, spin their laptops toward the player, and display "PRÓXIMAMENTE"!
 */
export class OpenWorldLoreAndCoders {
  readonly group = new THREE.Group();
  private plaqueRings: THREE.Mesh[] = [];

  // 3 Programmers Easter Egg
  private codersRoot: THREE.Group | null = null;
  private coders: CoderRig[] = [];
  private splineCodersGroup: THREE.Object3D | null = null;
  private splineLapScreens: THREE.Mesh[] = [];
  private splineHeads: THREE.Object3D[] = [];
  private rockAuraRing: THREE.Mesh | null = null;
  private revealTimer = 0;
  private screenTex: THREE.CanvasTexture | null = null;
  private codeTex: THREE.CanvasTexture | null = null;

  constructor(groundY: (x: number, z: number) => number) {
    this.group.name = 'OpenWorldLoreAndCoders';

    // 1) Subtle pulsing museum/info markers at each historical plaque
    const ringGeo = new THREE.RingGeometry(0.65, 0.92, 20);
    ringGeo.rotateX(-Math.PI / 2);
    for (const p of HISTORICAL_PLAQUES) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, mat);
      ring.position.set(p.x, groundY(p.x, p.z) + 0.08, p.z);
      this.plaqueRings.push(ring);
      this.group.add(ring);
    }

    // 2) Build the 3 Programmers Easter Egg seated on the Monumento frente a Carondelet
    this.buildMonumentCoders(groundY);
    if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
      void this.upgradeCodersWithSpline();
    }
  }

  private async upgradeCodersWithSpline(): Promise<void> {
    if (!this.codersRoot) return;
    try {
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.loadAsync(HD_EXTRAS_GLB_URL);
      const src = gltf.scene.getObjectByName('TresProgramadores_Sentados');
      if (!src) return;
      const clone = src.clone(true);
      clone.position.set(0, 0, 0);
      clone.rotation.set(0, 0, 0);
      clone.scale.set(1, 1, 1);
      clone.updateMatrixWorld(true);

      const mats = {
        skin: new THREE.MeshStandardMaterial({ color: 0xd19a72, roughness: 0.7 }),
        shirtLeft: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 }),
        shirtMid: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55 }),
        shirtRight: new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.65 }),
        pants: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 }),
        hairBlack: new THREE.MeshStandardMaterial({ color: 0x111115, roughness: 0.62 }),
        hairCopper: new THREE.MeshStandardMaterial({ color: 0xb8381d, roughness: 0.42, metalness: 0.15 }),
        laptop: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.75 }),
        aura: new THREE.MeshBasicMaterial({ color: 0xc026d3, transparent: true, opacity: 0.55 }),
      };

      this.splineLapScreens = [];
      this.splineHeads = [];
      clone.traverse((child) => {
        const m = child as THREE.Mesh;
        if (!m.isMesh) return;
        const n = m.name || '';
        if (/RockAura/i.test(n)) {
          m.material = mats.aura;
          this.rockAuraRing = m;
        } else if (/LapScreen/i.test(n)) {
          m.material = new THREE.MeshBasicMaterial({ color: 0xffffff, map: this.codeTex ?? undefined });
          this.splineLapScreens.push(m);
        } else if (/Lap/i.test(n)) {
          m.material = mats.laptop;
        } else if (/HairCopper/i.test(n)) {
          m.material = mats.hairCopper;
        } else if (/Hair|Spike/i.test(n)) {
          m.material = mats.hairBlack;
        } else if (/Head/i.test(n)) {
          m.material = mats.skin;
          this.splineHeads.push(m);
        } else if (/LeftMusc_Arm/i.test(n)) {
          m.material = mats.skin;
        } else if (/Thigh|Shin/i.test(n)) {
          m.material = mats.pants;
        } else if (/LeftMusc/i.test(n)) {
          m.material = mats.shirtLeft;
        } else if (/MidRock/i.test(n)) {
          m.material = mats.shirtMid;
        } else {
          m.material = mats.shirtRight;
        }
      });

      const box = new THREE.Box3().setFromObject(clone);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const s = 2.65 / Math.max(size.x, 1);
      clone.position.set(-center.x * s, -box.min.y * s - 0.18, -center.z * s);
      clone.scale.setScalar(s);

      this.codersRoot.clear();
      this.coders = [];
      this.splineCodersGroup = clone;
      this.codersRoot.add(clone);
    } catch {
      // Keep procedural coders fallback cleanly
    }
  }

  private makeScreenTexture(text: string, bg: string, fg: string): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 160;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 160);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 240, 144);
    ctx.fillStyle = fg;
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 82);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  private buildMonumentCoders(groundY: (x: number, z: number) => number): void {
    const baseX = CODERS_MONUMENT_POS.x;
    const baseZ = CODERS_MONUMENT_POS.z;
    const baseY = groundY(baseX, baseZ);

    const monument = new THREE.Group();
    monument.name = 'Carondelet_Monument_Coders';
    // Sit directly on the existing Plaza Grande monument stone step (y + 0.54), facing Carondelet (-Z)
    monument.position.set(baseX, baseY + 0.54, baseZ);
    monument.rotation.y = Math.PI;

    this.codeTex = this.makeScreenTexture('{ code: 593 }', '#091526', '#38bdf8');
    this.screenTex = this.makeScreenTexture('PRÓXIMAMENTE', '#0f0720', '#facc15');

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd19a72, roughness: 0.72 });
    const laptopChassis = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.75 });

    const specs = [
      // Left (from player's view facing the monument): muscular build ("medio musculoso")
      { x: 1.05, shirt: 0x1e293b, pants: 0x0f172a, shoulderW: 0.58, armR: 0.115, hair: 'short_dark', rockAura: false },
      // Center: rock aura ("aura rockera")
      { x: 0, shirt: 0x111827, pants: 0x1f2937, shoulderW: 0.44, armR: 0.085, hair: 'rock_spiky', rockAura: true },
      // Right (from player's view): copper-red & black dyed hair ("pintado el pelo medio cobrizo entre rojo y negro")
      { x: -1.05, shirt: 0x312e81, pants: 0x1e293b, shoulderW: 0.44, armR: 0.085, hair: 'copper_black', rockAura: false },
    ] as const;

    for (const sp of specs) {
      const coder = new THREE.Group();
      coder.position.set(sp.x, 0, 0);

      // Seated thighs & lower legs hanging off monument step
      const pantsMat = new THREE.MeshStandardMaterial({ color: sp.pants, roughness: 0.8 });
      const shirtMat = new THREE.MeshStandardMaterial({ color: sp.shirt, roughness: 0.65 });
      const torso = new THREE.Mesh(new THREE.BoxGeometry(sp.shoulderW, 0.54, 0.28), shirtMat);
      torso.position.set(0, 0.34, 0);
      coder.add(torso);

      for (const lx of [-0.12, 0.12]) {
        const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.42), pantsMat);
        thigh.position.set(lx, 0.08, 0.18);
        const shin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.14), pantsMat);
        shin.position.set(lx, -0.15, 0.36);
        coder.add(thigh, shin);
      }

      // Arms reaching toward the laptop on their lap
      const armGeo = new THREE.CylinderGeometry(sp.armR, sp.armR * 0.86, 0.42, 8);
      armGeo.rotateX(Math.PI * 0.36);
      const leftArm = new THREE.Mesh(armGeo, sp.shoulderW > 0.5 ? skinMat : shirtMat);
      leftArm.position.set(-sp.shoulderW * 0.52, 0.36, 0.18);
      const rightArm = new THREE.Mesh(armGeo, sp.shoulderW > 0.5 ? skinMat : shirtMat);
      rightArm.position.set(sp.shoulderW * 0.52, 0.36, 0.18);
      coder.add(leftArm, rightArm);

      // Head group (tilted slightly down looking at laptop, raises up during "Ver" animation!)
      const head = new THREE.Group();
      head.position.set(0, 0.76, 0.02);
      head.rotation.x = 0.28;
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), skinMat);
      head.add(skull);

      if (sp.hair === 'rock_spiky') {
        const hairMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.6 });
        const crown = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.34), hairMat);
        crown.position.set(0, 0.13, -0.02);
        const spike1 = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 6), hairMat);
        spike1.position.set(0, 0.24, 0.04);
        const spike2 = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 6), hairMat);
        spike2.position.set(-0.1, 0.22, -0.02);
        spike2.rotation.z = 0.35;
        const spike3 = spike2.clone();
        spike3.position.x = 0.1;
        spike3.rotation.z = -0.35;
        // Glowing rock aura ring around the center programmer!
        const auraMat = new THREE.MeshBasicMaterial({
          color: 0xc026d3,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
        });
        const aura = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.62, 22), auraMat);
        aura.rotation.x = -Math.PI / 2;
        aura.position.set(0, 0.03, 0.05);
        this.rockAuraRing = aura;
        coder.add(aura);
        head.add(crown, spike1, spike2, spike3);
      } else if (sp.hair === 'copper_black') {
        // Two-tone copper-red + black hair ("pintado el pelo medio cobrizo entre rojo y negro")
        const blackHair = new THREE.MeshStandardMaterial({ color: 0x111115, roughness: 0.65 });
        const copperRedHair = new THREE.MeshStandardMaterial({ color: 0xb8381d, roughness: 0.45, metalness: 0.15 });
        const baseHair = new THREE.Mesh(new THREE.SphereGeometry(0.195, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), blackHair);
        baseHair.position.set(0, 0.03, -0.02);
        const copperStreaks = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.24), copperRedHair);
        copperStreaks.position.set(0.02, 0.16, 0.04);
        copperStreaks.rotation.z = -0.12;
        head.add(baseHair, copperStreaks);
      } else {
        const shortHair = new THREE.Mesh(
          new THREE.SphereGeometry(0.188, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
          new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.75 }),
        );
        shortHair.position.set(0, 0.03, -0.01);
        head.add(shortHair);
      }
      coder.add(head);

      // Open Laptop resting on their lap (rotates 180° around Y during "Ver" to show "PRÓXIMAMENTE"!)
      const laptopPivot = new THREE.Group();
      laptopPivot.position.set(0, 0.2, 0.3);
      const baseLid = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.26), laptopChassis);
      const topLid = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.025), laptopChassis);
      topLid.position.set(0, 0.13, 0.12);
      topLid.rotation.x = 0.22;
      const screenMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: this.codeTex ?? undefined,
      });
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.2), screenMat);
      screen.position.set(0, 0.13, 0.104);
      screen.rotation.y = Math.PI;
      screen.rotation.x = -0.22;
      laptopPivot.add(baseLid, topLid, screen);
      coder.add(laptopPivot);

      monument.add(coder);
      this.coders.push({ root: coder, head, laptopPivot, screenMat, leftArm, rightArm });
    }

    this.codersRoot = monument;
    this.group.add(monument);
  }

  isNearCoders(px: number, pz: number): boolean {
    return Math.hypot(px - CODERS_MONUMENT_POS.x, pz - CODERS_MONUMENT_POS.z) < 6.4;
  }

  findNearbyPlaque(px: number, pz: number): HistoricalPlaque | null {
    for (const p of HISTORICAL_PLAQUES) {
      if (Math.hypot(px - p.x, pz - p.z) < 6.5) return p;
    }
    return null;
  }

  /** Trigger the 3-coders synchronized reveal animation ("PRÓXIMAMENTE")! */
  triggerCodersReveal(): boolean {
    if (this.revealTimer > 0.2) return false;
    this.revealTimer = 4.2;
    for (const c of this.coders) {
      if (this.screenTex) {
        c.screenMat.map = this.screenTex;
        c.screenMat.needsUpdate = true;
      }
    }
    for (const sc of this.splineLapScreens) {
      const mat = sc.material as THREE.MeshBasicMaterial;
      if (this.screenTex) {
        mat.map = this.screenTex;
        mat.needsUpdate = true;
      }
    }
    return true;
  }

  isCodersRevealing(): boolean {
    return this.revealTimer > 0;
  }

  update(dt: number, elapsed: number): void {
    if (dt <= 0) return;

    // Gentle pulse on historical info rings
    const pulse = 0.92 + Math.sin(elapsed * 2.8) * 0.08;
    for (const ring of this.plaqueRings) {
      ring.scale.setScalar(pulse);
    }

    // Center coder's rock aura pulse
    if (this.rockAuraRing) {
      this.rockAuraRing.rotation.z = elapsed * 1.4;
      const s = 1 + Math.sin(elapsed * 4.2) * 0.12;
      this.rockAuraRing.scale.setScalar(s);
    }

    // Animate the 3 programmers: typing idle OR synchronized "Ver" -> look up + turn laptops ("PRÓXIMAMENTE")
    if (this.revealTimer > 0) {
      this.revealTimer = Math.max(0, this.revealTimer - dt);
      const active = this.revealTimer > 0.5;
      for (const c of this.coders) {
        // Raise head to look straight at player
        const targetHeadX = active ? -0.14 : 0.28;
        c.head.rotation.x += (targetHeadX - c.head.rotation.x) * Math.min(1, dt * 8);
        // Spin laptop 180° so screen faces the player
        const targetLapY = active ? Math.PI : 0;
        c.laptopPivot.rotation.y += (targetLapY - c.laptopPivot.rotation.y) * Math.min(1, dt * 7);
        c.laptopPivot.position.y += ((active ? 0.34 : 0.2) - c.laptopPivot.position.y) * Math.min(1, dt * 7);
      }
      for (const h of this.splineHeads) {
        const target = active ? -0.22 : 0.18;
        h.rotation.x += (target - h.rotation.x) * Math.min(1, dt * 8);
      }
      for (const sc of this.splineLapScreens) {
        const targetY = active ? Math.PI : 0;
        sc.rotation.y += (targetY - sc.rotation.y) * Math.min(1, dt * 7);
      }
      if (this.revealTimer <= 0) {
        for (const c of this.coders) {
          c.laptopPivot.rotation.y = 0;
          c.laptopPivot.position.y = 0.2;
          c.head.rotation.x = 0.28;
          if (this.codeTex) {
            c.screenMat.map = this.codeTex;
            c.screenMat.needsUpdate = true;
          }
        }
        for (const sc of this.splineLapScreens) {
          sc.rotation.y = 0;
          const mat = sc.material as THREE.MeshBasicMaterial;
          if (this.codeTex) {
            mat.map = this.codeTex;
            mat.needsUpdate = true;
          }
        }
        if (this.splineCodersGroup) {
          for (const h of this.splineHeads) h.rotation.x = 0.18;
        }
      }
    } else {
      // Subtle typing motion on the laptops
      for (let i = 0; i < this.coders.length; i++) {
        const c = this.coders[i];
        c.leftArm.position.y = 0.36 + Math.sin(elapsed * 11 + i * 1.7) * 0.015;
        c.rightArm.position.y = 0.36 + Math.cos(elapsed * 12 + i * 2.1) * 0.015;
      }
    }
  }

  dispose(): void {
    this.screenTex?.dispose();
    this.codeTex?.dispose();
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
