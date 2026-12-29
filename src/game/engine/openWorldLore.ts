import * as THREE from 'three';
import { batchStaticMeshes } from './staticBatch';
import { buildAnimatedCharacter, type AnimatedCharacterRig } from './characters';
import type { CharacterLook } from '../types';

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
export const CASA_MUSEO_POS = { x: 158, z: -10 } as const;

export const HISTORICAL_PLAQUES: readonly HistoricalPlaque[] = [
  {
    id: 'lore_cuadro_taller',
    title: 'El Muralismo y la Casa frente a la Basílica',
    subtitle: 'Casa Taller · Arte Ecuatoriano · Siglo XX',
    fact: 'Las casas-taller del centro histórico quiteño reunieron a pintores, escultores y músicos que retrataron la identidad andina y la historia social del Ecuador mediante trazos expresivos y colores de la tierra.',
    x: 158,
    z: -10,
  },
  {
    id: 'lore_obra_manos',
    title: 'Obra: «Manos de los Andes»',
    subtitle: 'Expresionismo Indigenista · Sala Oeste',
    fact: 'Tributo en terracota, ocre, índigo y oro a la fuerza creadora de los pueblos andinos. Sus manos geométricas alzadas hacia el sol evocan el trazo angular y emotivo del muralismo ecuatoriano del siglo XX.',
    x: 152.4,
    z: -12.0,
  },
  {
    id: 'lore_obra_cotopaxi',
    title: 'Obra: «Atardecer sobre el Cotopaxi»',
    subtitle: 'Paisajismo Andino al Óleo · Sala Oeste',
    fact: 'Inspirada en la tradición paisajista de la Escuela de Bellas Artes de Quito, captura el cono nevado del Cotopaxi teñido de rosa y ámbar mientras la neblina desciende sobre el páramo y la laguna.',
    x: 152.4,
    z: -8.0,
  },
  {
    id: 'lore_obra_basilica',
    title: 'Obra: «Torres de la Basílica»',
    subtitle: 'Nocturno Quiteño · Sala Sur',
    fact: 'Pintada desde los balcones del barrio San Juan frente a la Basílica del Voto Nacional, contrapone la silueta neogótica de sus agujas y rosetón con el resplandor cálido del crepúsculo capitalino.',
    x: 155.3,
    z: -5.8,
  },
  {
    id: 'lore_obra_galapagos',
    title: 'Obra: «Galápagos Turquesa»',
    subtitle: 'Marina Insular · Sala Sur',
    fact: 'Celebra la luz única del archipiélago volcánico: caletas de agua turquesa, basaltos oscuros y siluetas de fauna marina bañadas por el oro del Pacífico ecuatorial.',
    x: 160.7,
    z: -5.8,
  },
  {
    id: 'lore_obra_chakana',
    title: 'Obra: «Chakana y Tejidos de Otavalo»',
    subtitle: 'Geometría Ancestral · Sala Este',
    fact: 'Reinterpreta la cruz escalonada andina (Chakana) y la maestría textil kichwa de Imbabura, entrelazando tintes naturales de cochinilla, añil y nogal en un tapiz de simetría cosmológica.',
    x: 163.6,
    z: -8.0,
  },
  {
    id: 'lore_obra_las_penas',
    title: 'Obra: «Las Peñas y el Río Guayas»',
    subtitle: 'Cromática Costeña · Sala Este',
    fact: 'Retrata las casas de madera pintadas de colores vibrantes que trepan por el Cerro Santa Ana hacia el faro, reflejándose en las aguas doradas del río Guayas al caer la tarde.',
    x: 163.6,
    z: -12.0,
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
  head: THREE.Object3D;
  laptopPivot: THREE.Group;
  screenMat: THREE.MeshBasicMaterial;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  charRig?: AnimatedCharacterRig;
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
  private textures: THREE.Texture[] = [];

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
    const outerRingGeo = new THREE.RingGeometry(0.65, 0.92, 20);
    outerRingGeo.rotateX(-Math.PI / 2);
    const galleryRingGeo = new THREE.RingGeometry(0.36, 0.52, 20);
    galleryRingGeo.rotateX(-Math.PI / 2);
    for (const p of HISTORICAL_PLAQUES) {
      const isMuseum = p.id === 'lore_cuadro_taller' || p.id.startsWith('lore_obra_');
      const mat = new THREE.MeshBasicMaterial({
        color: isMuseum ? 0xfde68a : 0xfacc15,
        transparent: true,
        opacity: isMuseum ? 0.55 : 0.65,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(isMuseum ? galleryRingGeo : outerRingGeo, mat);
      ring.position.set(p.x, groundY(p.x, p.z) + (isMuseum ? 0.28 : 0.08), p.z);
      this.plaqueRings.push(ring);
      this.group.add(ring);
    }

    // 2) Complete Enterable Casa Taller / Museo frente a la Basílica (x: 158, z: -10)
    this.buildCasaTallerMuseo(groundY);

    // 3) Build the 3 Programmers Easter Egg seated on the Monumento frente a Carondelet
    // (Uses real sculpted 32-bone human rigs + detailed laptops — never overwritten by blocky fallback GLB)
    this.buildMonumentCoders(groundY);
  }

  private trackTexture(tex: THREE.CanvasTexture | null): THREE.CanvasTexture | null {
    if (tex) this.textures.push(tex);
    return tex;
  }

  private makeTerracottaFloorTexture(): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#5c3a28';
    ctx.fillRect(0, 0, 256, 256);
    const tones = ['#b85d3b', '#a85032', '#c26843', '#9d4629', '#b25838'];
    const tile = 64;
    for (let gy = 0; gy < 4; gy++) {
      for (let gx = 0; gx < 4; gx++) {
        ctx.fillStyle = tones[(gx * 3 + gy * 5) % tones.length];
        ctx.fillRect(gx * tile + 2, gy * tile + 2, tile - 4, tile - 4);
        ctx.strokeStyle = 'rgba(255, 224, 194, 0.16)';
        ctx.lineWidth = 2;
        ctx.strokeRect(gx * tile + 4, gy * tile + 4, tile - 8, tile - 8);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(7, 5);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return this.trackTexture(tex);
  }

  private makeClayRoofTexture(): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#a34a2d';
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 16) {
      const grad = ctx.createLinearGradient(x, 0, x + 16, 0);
      grad.addColorStop(0, '#7c321c');
      grad.addColorStop(0.45, '#be5c39');
      grad.addColorStop(0.75, '#a34a2d');
      grad.addColorStop(1, '#6c2915');
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, 16, 256);
    }
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = 'rgba(42, 16, 8, 0.34)';
      ctx.fillRect(0, y, 256, 4);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 3);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return this.trackTexture(tex);
  }

  private makeMuseumSignTexture(): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#291a12';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, 480, 96);
    ctx.fillStyle = '#f8e7b5';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CASA TALLER · MUSEO', 256, 52);
    ctx.fillStyle = '#d4af37';
    ctx.font = '600 18px Georgia, serif';
    ctx.fillText('ARTE ECUATORIANO · FRENTE A LA BASÍLICA', 256, 90);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return this.trackTexture(tex);
  }

  private makeArtworkTexture(
    kind: 'manos' | 'cotopaxi' | 'basilica' | 'galapagos' | 'chakana' | 'las_penas',
  ): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 192;
    const ctx = c.getContext('2d');
    if (!ctx) return null;

    if (kind === 'manos') {
      // 1. Manos de los Andes (cubist-indigenist tribute in terracotta, ochre, indigo & gold)
      const bg = ctx.createLinearGradient(0, 0, 256, 192);
      bg.addColorStop(0, '#1e2952');
      bg.addColorStop(0.55, '#7c3322');
      bg.addColorStop(1, '#c87d28');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 256, 192);

      // Angular cubist mountain facets
      const facets: [number[][], string][] = [
        [[[0, 192], [75, 78], [135, 192]], '#312e66'],
        [[[95, 192], [176, 62], [256, 192]], '#9a3c26'],
        [[[150, 192], [218, 96], [256, 192]], '#d98a2b'],
        [[[0, 120], [56, 48], [116, 108]], '#263462'],
      ];
      for (const [pts, col] of facets) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#140f0d';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      // Radiant Andean gold sun
      ctx.fillStyle = '#f5c542';
      ctx.beginPath();
      ctx.arc(128, 46, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1b1411';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Expressive angular raised hands (left & right)
      const drawHand = (cx: number, flip: number) => {
        ctx.save();
        ctx.translate(cx, 152);
        ctx.scale(flip, 1);
        // Forearm & palm
        ctx.fillStyle = '#d98a4a';
        ctx.strokeStyle = '#16110e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-24, 42);
        ctx.lineTo(-18, -14);
        ctx.lineTo(22, -24);
        ctx.lineTo(26, 42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Fingers reaching upward
        const fingers = [
          [-16, -14, -22, -56],
          [-6, -18, -8, -68],
          [4, -20, 6, -70],
          [14, -22, 20, -60],
        ];
        for (const [x0, y0, x1, y1] of fingers) {
          ctx.fillStyle = '#e49f5e';
          ctx.beginPath();
          ctx.moveTo(x0 - 4, y0);
          ctx.lineTo(x1 - 3, y1);
          ctx.lineTo(x1 + 5, y1);
          ctx.lineTo(x0 + 5, y0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      };
      drawHand(92, 1);
      drawHand(164, -1);
    } else if (kind === 'cotopaxi') {
      // 2. Atardecer sobre el Cotopaxi
      const sky = ctx.createLinearGradient(0, 0, 0, 128);
      sky.addColorStop(0, '#2e1d4e');
      sky.addColorStop(0.45, '#9d3c63');
      sky.addColorStop(0.8, '#e87d42');
      sky.addColorStop(1, '#fbd37c');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 256, 192);

      // Soft sunset clouds
      ctx.fillStyle = 'rgba(254, 215, 170, 0.35)';
      ctx.fillRect(16, 36, 86, 10);
      ctx.fillRect(154, 26, 84, 9);

      // Distant Andean ridge
      ctx.fillStyle = '#3b2449';
      ctx.beginPath();
      ctx.moveTo(0, 134);
      ctx.lineTo(52, 98);
      ctx.lineTo(128, 122);
      ctx.lineTo(205, 92);
      ctx.lineTo(256, 130);
      ctx.lineTo(256, 192);
      ctx.lineTo(0, 192);
      ctx.closePath();
      ctx.fill();

      // Cotopaxi volcano cone
      ctx.fillStyle = '#4a2b46';
      ctx.beginPath();
      ctx.moveTo(34, 146);
      ctx.lineTo(116, 42);
      ctx.lineTo(140, 42);
      ctx.lineTo(222, 146);
      ctx.closePath();
      ctx.fill();

      // Glowing rose-gold snowcap
      const snow = ctx.createLinearGradient(104, 42, 152, 98);
      snow.addColorStop(0, '#fff4e6');
      snow.addColorStop(0.6, '#fbcfe8');
      snow.addColorStop(1, '#f59e0b');
      ctx.fillStyle = snow;
      ctx.beginPath();
      ctx.moveTo(116, 42);
      ctx.lineTo(140, 42);
      ctx.lineTo(166, 88);
      ctx.lineTo(148, 82);
      ctx.lineTo(132, 96);
      ctx.lineTo(114, 80);
      ctx.lineTo(92, 90);
      ctx.closePath();
      ctx.fill();

      // Páramo foreground & highland lagoon reflection
      ctx.fillStyle = '#2d3a24';
      ctx.fillRect(0, 142, 256, 50);
      const lake = ctx.createLinearGradient(72, 150, 196, 184);
      lake.addColorStop(0, '#6d28d9');
      lake.addColorStop(0.5, '#f97316');
      lake.addColorStop(1, '#fde68a');
      ctx.fillStyle = lake;
      ctx.beginPath();
      ctx.ellipse(128, 168, 72, 15, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'basilica') {
      // 3. Torres de la Basílica (neogothic Quito skyline at dusk)
      const sky = ctx.createLinearGradient(0, 0, 0, 155);
      sky.addColorStop(0, '#0f172a');
      sky.addColorStop(0.45, '#1e3a8a');
      sky.addColorStop(0.78, '#c2410c');
      sky.addColorStop(1, '#fbbf24');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 256, 192);

      // Crescent moon & stars
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(212, 34, 9, 0, Math.PI * 2);
      ctx.fill();

      // Neogothic twin towers silhouette
      ctx.fillStyle = '#18181b';
      // Left tower + spire
      ctx.fillRect(74, 62, 34, 96);
      ctx.beginPath();
      ctx.moveTo(74, 62);
      ctx.lineTo(91, 14);
      ctx.lineTo(108, 62);
      ctx.closePath();
      ctx.fill();
      // Right tower + spire
      ctx.fillRect(148, 62, 34, 96);
      ctx.beginPath();
      ctx.moveTo(148, 62);
      ctx.lineTo(165, 14);
      ctx.lineTo(182, 62);
      ctx.closePath();
      ctx.fill();
      // Central nave & gable
      ctx.fillRect(104, 88, 48, 72);
      ctx.beginPath();
      ctx.moveTo(104, 88);
      ctx.lineTo(128, 58);
      ctx.lineTo(152, 88);
      ctx.closePath();
      ctx.fill();

      // Glowing rose window & lancet windows
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(128, 108, 11, 0, Math.PI * 2);
      ctx.fill();
      for (const wx of [87, 161]) {
        ctx.fillRect(wx, 76, 8, 22);
        ctx.fillRect(wx, 110, 8, 22);
      }

      // Quito colonial hillside houses with warm lights
      ctx.fillStyle = '#27201e';
      ctx.fillRect(0, 148, 256, 44);
      ctx.fillStyle = '#fb923c';
      for (let i = 0; i < 16; i++) {
        ctx.fillRect(8 + i * 16, 158 + (i % 3) * 8, 6, 6);
      }
    } else if (kind === 'galapagos') {
      // 4. Galápagos Turquesa
      const sky = ctx.createLinearGradient(0, 0, 0, 96);
      sky.addColorStop(0, '#0369a1');
      sky.addColorStop(0.65, '#f59e0b');
      sky.addColorStop(1, '#fef08a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 256, 96);

      // Golden Pacific sun
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(182, 74, 20, 0, Math.PI * 2);
      ctx.fill();

      // Turquoise lagoon sea
      const sea = ctx.createLinearGradient(0, 96, 0, 192);
      sea.addColorStop(0, '#0d9488');
      sea.addColorStop(0.45, '#14b8a6');
      sea.addColorStop(1, '#065f46');
      ctx.fillStyle = sea;
      ctx.fillRect(0, 96, 256, 96);

      // Shimmering sun reflection
      ctx.fillStyle = 'rgba(254, 240, 138, 0.5)';
      for (let y = 102; y < 166; y += 9) {
        const w = 44 - (y - 102) * 0.4;
        ctx.fillRect(182 - w / 2, y, w, 4);
      }

      // Dark volcanic basalt lava cliffs
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.moveTo(0, 192);
      ctx.lineTo(0, 114);
      ctx.lineTo(42, 108);
      ctx.lineTo(86, 138);
      ctx.lineTo(118, 192);
      ctx.closePath();
      ctx.fill();

      // Iconic marine sea turtle / iguana silhouette in turquoise cove
      ctx.fillStyle = '#042f2e';
      ctx.beginPath();
      ctx.ellipse(154, 152, 22, 13, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(178, 146, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(156, 134, 14, 5, -0.7, 0, Math.PI * 2);
      ctx.ellipse(152, 168, 14, 5, 0.7, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'chakana') {
      // 5. Chakana y Tejidos de Otavalo
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(0, 0, 256, 192);

      // Woven horizontal textile bands
      const bands = ['#b91c1c', '#d97706', '#0d9488', '#f5f0e1', '#7e22ce'];
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = bands[i % bands.length];
        ctx.fillRect(0, i * 10, 256, 6);
        ctx.fillRect(0, 186 - i * 10, 256, 6);
      }

      // Stepped Andean Cross (Chakana) centerpiece
      const drawSteppedCross = (cx: number, cy: number, unit: number, color: string) => {
        ctx.fillStyle = color;
        ctx.fillRect(cx - unit * 3, cy - unit, unit * 6, unit * 2);
        ctx.fillRect(cx - unit, cy - unit * 3, unit * 2, unit * 6);
        ctx.fillRect(cx - unit * 2, cy - unit * 2, unit * 4, unit * 4);
      };
      drawSteppedCross(128, 96, 18, '#facc15');
      drawSteppedCross(128, 96, 12, '#dc2626');
      drawSteppedCross(128, 96, 6, '#14b8a6');
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.arc(128, 96, 7, 0, Math.PI * 2);
      ctx.fill();

      // Side Otavalo geometric diamonds
      for (const dx of [38, 218]) {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(dx, 66);
        ctx.lineTo(dx + 22, 96);
        ctx.lineTo(dx, 126);
        ctx.lineTo(dx - 22, 96);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#0ea5e9';
        ctx.beginPath();
        ctx.moveTo(dx, 78);
        ctx.lineTo(dx + 12, 96);
        ctx.lineTo(dx, 114);
        ctx.lineTo(dx - 12, 96);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // 6. Las Peñas y el Río Guayas
      const sky = ctx.createLinearGradient(0, 0, 0, 120);
      sky.addColorStop(0, '#1d4ed8');
      sky.addColorStop(0.55, '#fb7185');
      sky.addColorStop(1, '#fde047');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 256, 126);

      // Cerro Santa Ana hillside
      ctx.fillStyle = '#166534';
      ctx.beginPath();
      ctx.moveTo(0, 134);
      ctx.lineTo(132, 34);
      ctx.lineTo(256, 134);
      ctx.closePath();
      ctx.fill();

      // White & blue lighthouse at summit
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(124, 14, 14, 30);
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(124, 22, 14, 6);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(131, 13, 6, 0, Math.PI * 2);
      ctx.fill();

      // Colorful stacked wooden Las Peñas houses
      const houseColors = ['#ef4444', '#06b6d4', '#facc15', '#ec4899', '#3b82f6', '#f97316', '#22c55e'];
      const houses = [
        [30, 102, 28, 28],
        [62, 92, 30, 38],
        [96, 74, 32, 56],
        [132, 68, 30, 62],
        [166, 86, 30, 44],
        [200, 102, 28, 28],
        [76, 60, 24, 26],
        [146, 52, 24, 26],
      ];
      houses.forEach(([hx, hy, hw, hh], i) => {
        ctx.fillStyle = houseColors[i % houseColors.length];
        ctx.fillRect(hx, hy, hw, hh);
        ctx.fillStyle = '#7c2d12';
        ctx.fillRect(hx - 2, hy - 4, hw + 4, 5);
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(hx + 6, hy + 7, 6, 8);
        ctx.fillRect(hx + hw - 12, hy + 7, 6, 8);
      });

      // Glowing Guayas River reflections
      const river = ctx.createLinearGradient(0, 130, 0, 192);
      river.addColorStop(0, '#1e3a8a');
      river.addColorStop(0.5, '#0284c7');
      river.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = river;
      ctx.fillRect(0, 130, 256, 62);
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(253, 224, 71, 0.55)' : 'rgba(251, 113, 133, 0.45)';
        ctx.fillRect(14 + ((i * 37) % 210), 138 + (i % 5) * 10, 26, 4);
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return this.trackTexture(tex);
  }

  private buildCasaTallerMuseo(groundY: (x: number, z: number) => number): void {
    const cx = CASA_MUSEO_POS.x;
    const cz = CASA_MUSEO_POS.z;
    const cy = groundY(cx, cz);

    const house = new THREE.Group();
    house.name = 'CasaTallerMuseo_Basilica';
    house.position.set(cx, cy, cz);

    // Materials
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 });
    const carvedStoneMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.85 });
    const adobeMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.88 });
    const interiorWallMat = new THREE.MeshStandardMaterial({ color: 0xfaf6ee, roughness: 0.9 });
    const cedarMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.72 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.45, metalness: 0.75 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      roughness: 0.15,
      metalness: 0.3,
      transparent: true,
      opacity: 0.45,
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.32, metalness: 0.8 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xb48a2c, roughness: 0.35, metalness: 0.75 });

    const floorTex = this.makeTerracottaFloorTexture();
    const floorMat = new THREE.MeshStandardMaterial({
      color: floorTex ? 0xffffff : 0xb85d3b,
      ...(floorTex ? { map: floorTex } : {}),
      roughness: 0.78,
    });

    const roofTex = this.makeClayRoofTexture();
    const roofMat = new THREE.MeshStandardMaterial({
      color: roofTex ? 0xffffff : 0xa34a2d,
      ...(roofTex ? { map: roofTex } : {}),
      roughness: 0.82,
    });

    // Dimensions: width 14m (x: -7..+7), depth 11m (z: -5.5..+5.5), wall height 4.8m
    // Front facade faces -Z (toward the Basílica at x: 160, z: -48)

    // 1) Volcanic-stone foundation plinth & entrance steps
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(15.0, 0.24, 12.0), stoneMat);
    plinth.position.set(0, 0.12, 0);
    house.add(plinth);

    const step1 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 0.85), carvedStoneMat);
    step1.position.set(0, 0.06, -6.35);
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.18, 0.5), carvedStoneMat);
    step2.position.set(0, 0.15, -5.9);
    house.add(step1, step2);

    // 2) Terracotta-tiled gallery floor
    const floor = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.04, 10.8), floorMat);
    floor.position.set(0, 0.25, 0);
    house.add(floor);

    // 3) Whitewashed colonial adobe walls (enterable! 3.4m wide doorway at z = -5.5)
    const wallH = 4.65;
    const wallBaseY = 0.24 + wallH / 2;
    const wallThick = 0.38;

    // Back wall (South, z = +5.5)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(14.38, wallH, wallThick), adobeMat);
    backWall.position.set(0, wallBaseY, 5.5);
    const backWainscot = new THREE.Mesh(new THREE.BoxGeometry(13.7, 0.82, 0.06), stoneMat);
    backWainscot.position.set(0, 0.65, 5.29);
    house.add(backWall, backWainscot);

    // West wall (x = -7.0) & East wall (x = +7.0)
    for (const sx of [-1, 1]) {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallH, 11.0), adobeMat);
      sideWall.position.set(sx * 7.0, wallBaseY, 0);
      const sideWainscot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.82, 10.7), stoneMat);
      sideWainscot.position.set(sx * 6.79, 0.65, 0);
      const extPlinthTrim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.65, 11.2), stoneMat);
      extPlinthTrim.position.set(sx * 7.2, 0.56, 0);
      house.add(sideWall, sideWainscot, extPlinthTrim);
    }

    // Front wall (North, z = -5.5) with wide 3.4m open doorway (x: -1.7..+1.7, y: 0.24..3.54)
    const frontSegW = 5.49;
    const frontLeft = new THREE.Mesh(new THREE.BoxGeometry(frontSegW, wallH, wallThick), adobeMat);
    frontLeft.position.set(-4.445, wallBaseY, -5.5);
    const frontRight = new THREE.Mesh(new THREE.BoxGeometry(frontSegW, wallH, wallThick), adobeMat);
    frontRight.position.set(4.445, wallBaseY, -5.5);
    const frontTransom = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.35, wallThick), adobeMat);
    frontTransom.position.set(0, 4.215, -5.5);
    // Exterior volcanic-stone dado along front facade
    const frontDadoL = new THREE.Mesh(new THREE.BoxGeometry(5.55, 0.72, 0.08), stoneMat);
    frontDadoL.position.set(-4.45, 0.6, -5.72);
    const frontDadoR = new THREE.Mesh(new THREE.BoxGeometry(5.55, 0.72, 0.08), stoneMat);
    frontDadoR.position.set(4.45, 0.6, -5.72);
    house.add(frontLeft, frontRight, frontTransom, frontDadoL, frontDadoR);

    // Carved volcanic-stone entrance archway (3.4m wide opening)
    for (const sx of [-1.85, 1.85]) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.36, 3.45, 0.56), carvedStoneMat);
      pilaster.position.set(sx, 1.96, -5.54);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 0.66), stoneMat);
      cap.position.set(sx, 3.68, -5.54);
      house.add(pilaster, cap);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.28, 0.58), carvedStoneMat);
    lintel.position.set(0, 3.82, -5.54);
    const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.64), stoneMat);
    keystone.position.set(0, 3.88, -5.58);
    house.add(lintel, keystone);

    // Museum sign plaque above entrance archway
    const signTex = this.makeMuseumSignTexture();
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.76, 0.08),
      new THREE.MeshStandardMaterial({
        color: signTex ? 0xffffff : 0x291a12,
        ...(signTex ? { map: signTex } : {}),
        roughness: 0.5,
      }),
    );
    signBoard.position.set(0, 4.42, -5.74);
    house.add(signBoard);

    // Colonial wrought-iron lanterns flanking the entrance
    const lanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    for (const lx of [-2.28, 2.28]) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.36), ironMat);
      bracket.position.set(lx, 3.05, -5.84);
      const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.32, 6), lanternGlowMat);
      cage.position.set(lx, 2.86, -5.96);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.14, 6), ironMat);
      cap.position.set(lx, 3.08, -5.96);
      house.add(bracket, cage, cap);
    }

    // Helper: timber-framed colonial window with wrought-iron balcony
    const addColonialWindow = (wx: number, wy: number, wz: number, rotY: number) => {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, wz);
      wg.rotation.y = rotY;
      // Outer cedar frame
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.56, 2.05, 0.14), cedarMat);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.82, 0.16), glassMat);
      // Mullions
      const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.82, 0.18), cedarMat);
      const mullH = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.06, 0.18), cedarMat);
      // Wooden shutters
      for (const sx of [-0.94, 0.94]) {
        const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.98, 0.06), cedarMat);
        shutter.position.set(sx, 0, 0.08);
        wg.add(shutter);
      }
      // Stone balcony slab & corbels
      const slab = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.14, 0.62), carvedStoneMat);
      slab.position.set(0, -1.06, 0.32);
      for (const cx2 of [-0.72, 0.72]) {
        const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.45), stoneMat);
        corbel.position.set(cx2, -1.24, 0.22);
        wg.add(corbel);
      }
      // Wrought-iron railing
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.05, 0.05), ironMat);
      railTop.position.set(0, -0.32, 0.58);
      const railBot = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.05, 0.05), ironMat);
      railBot.position.set(0, -0.96, 0.58);
      wg.add(frame, pane, mullV, mullH, slab, railTop, railBot);
      for (let bi = -4; bi <= 4; bi++) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.66, 6), ironMat);
        bar.position.set(bi * 0.22, -0.64, 0.58);
        wg.add(bar);
      }
      for (const sideX of [-0.96, 0.96]) {
        const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.56), ironMat);
        sideRail.position.set(sideX, -0.32, 0.3);
        wg.add(sideRail);
      }
      house.add(wg);
    };

    // Front facade windows facing Basílica (-Z -> rotY = Math.PI)
    addColonialWindow(-4.4, 2.45, -5.72, Math.PI);
    addColonialWindow(4.4, 2.45, -5.72, Math.PI);
    // Side facade windows
    addColonialWindow(-7.22, 2.45, -2.2, -Math.PI / 2);
    addColonialWindow(-7.22, 2.45, 2.2, -Math.PI / 2);
    addColonialWindow(7.22, 2.45, -2.2, Math.PI / 2);
    addColonialWindow(7.22, 2.45, 2.2, Math.PI / 2);

    // 4) Exposed dark cedar ceiling beams & warm overhead gallery track lights
    const ceilingDeck = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.14, 11.0), interiorWallMat);
    ceilingDeck.position.set(0, 4.86, 0);
    house.add(ceilingDeck);

    for (let bz = -4.2; bz <= 4.21; bz += 2.1) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.24, 0.22), cedarMat);
      beam.position.set(0, 4.66, bz);
      house.add(beam);
    }
    for (const bx of [-3.5, 3.5]) {
      const purlin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 10.7), cedarMat);
      purlin.position.set(bx, 4.74, 0);
      house.add(purlin);
    }

    // Gallery track rails & spotlights
    const trackConfigs: [number, number, number, number][] = [
      [-5.1, 4.35, 0, 7.6],
      [5.1, 4.35, 0, 7.6],
      [0, 4.35, 3.6, 8.2],
    ];
    const spotLensMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
    for (let ti = 0; ti < trackConfigs.length; ti++) {
      const [tx, ty, tz, len] = trackConfigs[ti];
      const isZ = ti < 2;
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(isZ ? 0.06 : len, 0.05, isZ ? len : 0.06),
        ironMat,
      );
      rail.position.set(tx, ty, tz);
      house.add(rail);

      const offsets = [-2.2, 2.2];
      for (const off of offsets) {
        const sx = isZ ? tx : off;
        const sz = isZ ? off : tz;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 6), ironMat);
        stem.position.set(sx, ty + 0.15, sz);
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.24, 8), ironMat);
        can.position.set(sx, ty - 0.1, sz);
        if (ti === 0) can.rotation.z = -0.55;
        else if (ti === 1) can.rotation.z = 0.55;
        else can.rotation.x = 0.55;
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.085, 8), spotLensMat);
        lens.position.set(0, -0.125, 0);
        lens.rotation.x = Math.PI / 2;
        can.add(lens);
        house.add(stem, can);
      }
    }

    // Warm interior gallery lighting
    const galleryLight = new THREE.PointLight(0xffe4b5, 1.35, 16, 1.5);
    galleryLight.position.set(0, 4.1, 0.2);
    house.add(galleryLight);

    // 5) Overhanging pitched clay-tile roof (#a34a2d) with cedar eaves
    const roofOverhangX = 15.8;
    const roofSlopeLen = 6.95;
    const roofAngle = 0.34;
    const roofFront = new THREE.Mesh(new THREE.BoxGeometry(roofOverhangX, 0.22, roofSlopeLen), roofMat);
    roofFront.position.set(0, 5.95, -3.18);
    roofFront.rotation.x = -roofAngle;
    const roofBack = new THREE.Mesh(new THREE.BoxGeometry(roofOverhangX, 0.22, roofSlopeLen), roofMat);
    roofBack.position.set(0, 5.95, 3.18);
    roofBack.rotation.x = roofAngle;
    const ridgeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, roofOverhangX + 0.1, 8), roofMat);
    ridgeCap.rotation.z = Math.PI / 2;
    ridgeCap.position.set(0, 7.12, 0);
    house.add(roofFront, roofBack, ridgeCap);

    // Triangular adobe gable pediments on West & East ends
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-5.5, 0);
    gableShape.lineTo(5.5, 0);
    gableShape.lineTo(0, 2.25);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.36, bevelEnabled: false });
    for (const gx of [-7.18, 6.82]) {
      const gable = new THREE.Mesh(gableGeo, adobeMat);
      gable.rotation.y = Math.PI / 2;
      gable.position.set(gx, 4.88, 0);
      house.add(gable);
    }

    // 6) 6 Complete Original Framed Artworks mounted on the interior gallery walls
    const artworks: {
      kind: 'manos' | 'cotopaxi' | 'basilica' | 'galapagos' | 'chakana' | 'las_penas';
      fallback: number;
      x: number;
      y: number;
      z: number;
      rotY: number;
    }[] = [
      { kind: 'manos', fallback: 0xc87d28, x: -6.76, y: 2.45, z: -2.0, rotY: Math.PI / 2 },
      { kind: 'cotopaxi', fallback: 0xe87d42, x: -6.76, y: 2.45, z: 2.0, rotY: Math.PI / 2 },
      { kind: 'basilica', fallback: 0x1e3a8a, x: -2.7, y: 2.45, z: 5.26, rotY: Math.PI },
      { kind: 'galapagos', fallback: 0x14b8a6, x: 2.7, y: 2.45, z: 5.26, rotY: Math.PI },
      { kind: 'chakana', fallback: 0xfacc15, x: 6.76, y: 2.45, z: 2.0, rotY: -Math.PI / 2 },
      { kind: 'las_penas', fallback: 0x06b6d4, x: 6.76, y: 2.45, z: -2.0, rotY: -Math.PI / 2 },
    ];

    for (const art of artworks) {
      const frameGroup = new THREE.Group();
      frameGroup.position.set(art.x, art.y, art.z);
      frameGroup.rotation.y = art.rotY;

      // Outer dark cedar museum frame
      const outerFrame = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.84, 0.1), cedarMat);
      // Beveled gilded gold inner molding
      const goldFrame = new THREE.Mesh(new THREE.BoxGeometry(2.18, 1.64, 0.115), goldMat);
      // Linen gallery mat
      const matBoard = new THREE.Mesh(
        new THREE.BoxGeometry(2.04, 1.5, 0.125),
        new THREE.MeshStandardMaterial({ color: 0xf5f0e6, roughness: 0.9 }),
      );
      // Artwork canvas plane
      const artTex = this.makeArtworkTexture(art.kind);
      const canvasMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.9, 1.38),
        new THREE.MeshStandardMaterial({
          color: artTex ? 0xffffff : art.fallback,
          ...(artTex ? { map: artTex } : {}),
          roughness: 0.55,
        }),
      );
      canvasMesh.position.z = 0.068;

      // Small brass museum plaque below each painting
      const nameplate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.03), brassMat);
      nameplate.position.set(0, -1.08, 0.02);

      frameGroup.add(outerFrame, goldFrame, matBoard, canvasMesh, nameplate);
      house.add(frameGroup);
    }

    // 7) 2 Wooden Studio Easels with Palette & Brushes
    const addStudioEasel = (ex: number, ez: number, rotY: number, artKind: 'manos' | 'cotopaxi') => {
      const eg = new THREE.Group();
      eg.position.set(ex, 0.26, ez);
      eg.rotation.y = rotY;

      // A-frame front legs + back leg
      for (const lx of [-0.32, 0.32]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.9, 0.06), cedarMat);
        leg.position.set(lx * 0.72, 0.92, 0.12);
        leg.rotation.z = lx < 0 ? -0.14 : 0.14;
        leg.rotation.x = -0.14;
        eg.add(leg);
      }
      const backLeg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.85, 0.06), cedarMat);
      backLeg.position.set(0, 0.88, -0.45);
      backLeg.rotation.x = 0.36;
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.06, 0.12), cedarMat);
      ledge.position.set(0, 0.88, 0.22);

      // Work-in-progress canvas on easel
      const wipTex = this.makeArtworkTexture(artKind);
      const wipCanvas = new THREE.Mesh(
        new THREE.BoxGeometry(0.78, 0.62, 0.04),
        new THREE.MeshStandardMaterial({
          color: wipTex ? 0xffffff : 0xd98a2b,
          ...(wipTex ? { map: wipTex } : {}),
          roughness: 0.7,
        }),
      );
      wipCanvas.position.set(0, 1.24, 0.14);
      wipCanvas.rotation.x = -0.16;

      // Small side stool with artist's palette & brush jar
      const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.56, 8), cedarMat);
      stool.position.set(0.62, 0.28, 0.08);
      const palette = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.02, 12).scale(1.2, 1, 0.85),
        new THREE.MeshStandardMaterial({ color: 0xd6b485, roughness: 0.75 }),
      );
      palette.position.set(0.56, 0.58, 0.14);
      const paintColors = [0xdc2626, 0xfacc15, 0x2563eb, 0x16a34a, 0xf8fafc];
      paintColors.forEach((hex, idx) => {
        const ang = (idx / paintColors.length) * Math.PI * 1.5 - 0.5;
        const dab = new THREE.Mesh(
          new THREE.SphereGeometry(0.026, 6, 6),
          new THREE.MeshStandardMaterial({ color: hex, roughness: 0.4 }),
        );
        dab.position.set(0.56 + Math.cos(ang) * 0.12, 0.595, 0.14 + Math.sin(ang) * 0.09);
        eg.add(dab);
      });

      // Jar with upright brushes
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.06, 0.14, 8),
        new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.6 }),
      );
      jar.position.set(0.72, 0.63, -0.02);
      for (let bi = 0; bi < 3; bi++) {
        const brush = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 5), cedarMat);
        brush.position.set(0.71 + bi * 0.015, 0.74, -0.02 + (bi - 1) * 0.015);
        brush.rotation.z = (bi - 1) * 0.18;
        eg.add(brush);
      }

      eg.add(backLeg, ledge, wipCanvas, stool, palette, jar);
      house.add(eg);
    };

    addStudioEasel(-4.6, -3.5, 0.65, 'manos');
    addStudioEasel(4.6, -3.5, -0.65, 'cotopaxi');

    // 8) 2 Sculpted Andean Ceramic / Bronze Busts on Stone Pedestals
    const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.42, metalness: 0.12 });
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x785a32, roughness: 0.34, metalness: 0.78 });

    const addPedestalSculpture = (px: number, pz: number, isBronze: boolean) => {
      const pg = new THREE.Group();
      pg.position.set(px, 0.26, pz);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, 0.86), stoneMat);
      base.position.y = 0.07;
      const column = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.96, 0.64), carvedStoneMat);
      column.position.y = 0.62;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.1, 0.82), stoneMat);
      cap.position.y = 1.15;

      const mat = isBronze ? bronzeMat : ceramicMat;
      const plinthSmall = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.14, 10), stoneMat);
      plinthSmall.position.y = 1.27;
      const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.26), mat);
      shoulders.position.y = 1.48;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.14, 8), mat);
      neck.position.y = 1.66;
      const bustHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10).scale(0.92, 1.15, 0.95), mat);
      bustHead.position.y = 1.86;
      const crown = new THREE.Mesh(
        isBronze ? new THREE.ConeGeometry(0.18, 0.2, 6) : new THREE.TorusGeometry(0.15, 0.035, 8, 16),
        goldMat,
      );
      crown.position.y = isBronze ? 2.08 : 1.98;
      if (!isBronze) crown.rotation.x = Math.PI / 2;

      pg.add(base, column, cap, plinthSmall, shoulders, neck, bustHead, crown);
      house.add(pg);
    };

    addPedestalSculpture(-2.8, 1.6, false);
    addPedestalSculpture(2.8, 1.6, true);

    // 9) Center Wooden Museum Bench
    const bench = new THREE.Group();
    bench.position.set(0, 0.26, -0.35);
    for (const sz of [-0.22, 0, 0.22]) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.07, 0.18), cedarMat);
      slat.position.set(0, 0.46, sz);
      bench.add(slat);
    }
    for (const lx of [-1.05, 1.05]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.62), cedarMat);
      leg.position.set(lx, 0.22, 0);
      const brassFoot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.64), brassMat);
      brassFoot.position.set(lx, 0.03, 0);
      bench.add(leg, brassFoot);
    }
    house.add(bench);

    batchStaticMeshes(house);
    this.group.add(house);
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

    const laptopChassis = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.24, metalness: 0.86 });
    const laptopDeck = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.3 });
    const laptopBezel = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.35, metalness: 0.2 });
    const keyGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });
    const studMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.92 });
    const copperHairMat = new THREE.MeshStandardMaterial({ color: 0xb8381d, roughness: 0.46, metalness: 0.12 });

    // Create a subtle contact shadow texture when running in browser
    const shadowTex = (() => {
      if (typeof document === 'undefined') return new THREE.CanvasTexture({} as HTMLCanvasElement);
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d')!;
      const rad = g.createRadialGradient(32, 32, 4, 32, 32, 30);
      rad.addColorStop(0, 'rgba(0,0,0,0.45)');
      rad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rad;
      g.fillRect(0, 0, 64, 64);
      const t = new THREE.CanvasTexture(c);
      this.textures.push(t);
      return t;
    })();

    const specs: Array<{
      x: number;
      look: CharacterLook;
      scaleX: number;
      scaleY: number;
      scaleZ: number;
      style: 'muscular' | 'rocker' | 'copper_black';
    }> = [
      // Left (from player's view facing the monument): athletic / muscular build ("medio musculoso")
      {
        x: 1.05,
        look: {
          coatColor: 0x1e293b,
          pantsColor: 0x0f172a,
          shirtColor: 0x334155,
          accentColor: 0x38bdf8,
          hatColor: 0x1e293b,
          hatStyle: 'none',
          hairStyle: 'short',
          hairColor: 0x181412,
          skinColor: 0xd49a72,
          outfitStyle: 'guayabera',
        },
        scaleX: 1.18,
        scaleY: 1.04,
        scaleZ: 1.12,
        style: 'muscular',
      },
      // Center: rock aura ("aura rockera") — black leather jacket, silver studs, long rock hair & violet aura
      {
        x: 0,
        look: {
          coatColor: 0x111318,
          pantsColor: 0x18181b,
          shirtColor: 0x1f2937,
          accentColor: 0xc026d3,
          hatColor: 0x111318,
          hatStyle: 'none',
          hairStyle: 'long',
          hairColor: 0x09090b,
          skinColor: 0xd9a47e,
          outfitStyle: 'jacket',
        },
        scaleX: 1.02,
        scaleY: 1.02,
        scaleZ: 1.02,
        style: 'rocker',
      },
      // Right (from player's view): two-tone copper-red & black dyed hair ("pintado el pelo medio cobrizo entre rojo y negro")
      {
        x: -1.05,
        look: {
          coatColor: 0x312e81,
          pantsColor: 0x1e293b,
          shirtColor: 0x0f172a,
          accentColor: 0xf97316,
          hatColor: 0x111115,
          hatStyle: 'none',
          hairStyle: 'short',
          hairColor: 0x111115,
          skinColor: 0xd69f78,
          outfitStyle: 'jacket',
        },
        scaleX: 1.0,
        scaleY: 1.01,
        scaleZ: 1.0,
        style: 'copper_black',
      },
    ];

    for (const sp of specs) {
      const coder = new THREE.Group();
      coder.position.set(sp.x, 0, 0);

      let headNode: THREE.Object3D;
      let leftArmNode: THREE.Object3D;
      let rightArmNode: THREE.Object3D;
      let charRig: AnimatedCharacterRig | undefined;

      if (typeof document !== 'undefined') {
        // Real sculpted 32-bone human character seated naturally on the monument step!
        const rig = buildAnimatedCharacter(sp.look, 'hero', shadowTex, 0.92);
        rig.shadowMesh.visible = false;
        rig.root.scale.set(0.92 * sp.scaleX, 0.92 * sp.scaleY, 0.92 * sp.scaleZ);
        // Keep pelvis at its natural bind-pose height (0.95) and shift root.y instead
        // so skinned bones NEVER stretch or distort!
        rig.root.position.set(0, -0.78, 0.04);
        rig.joints.spineLower.rotation.x = 0.06;
        rig.joints.spineMid.rotation.x = 0.05;
        // Seated legs hanging naturally off the step
        rig.joints.hipL.rotation.set(-Math.PI * 0.48, 0.06, -0.04);
        rig.joints.hipR.rotation.set(-Math.PI * 0.48, -0.06, 0.04);
        rig.joints.kneeL.rotation.x = Math.PI * 0.48;
        rig.joints.kneeR.rotation.x = Math.PI * 0.48;
        rig.joints.ankleL.rotation.x = 0.1;
        rig.joints.ankleR.rotation.x = 0.1;
        // Natural typing arm pose (shoulders forward, elbows bent comfortably toward laptop)
        rig.joints.shoulderL.rotation.set(-0.55, 0.16, -0.1);
        rig.joints.shoulderR.rotation.set(-0.55, -0.16, 0.1);
        rig.joints.elbowL.rotation.set(-0.92, 0, 0.14);
        rig.joints.elbowR.rotation.set(-0.92, 0, -0.14);
        rig.joints.wristL.rotation.set(0.22, 0, 0);
        rig.joints.wristR.rotation.set(0.22, 0, 0);
        rig.joints.head.rotation.x = 0.26;

        if (sp.style === 'rocker') {
          // Silver rocker jacket shoulder studs + glowing violet aura ring
          for (const sx of [-0.14, 0.14]) {
            for (let si = 0; si < 3; si++) {
              const stud = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.022, 6), studMat);
              stud.position.set(sx, 0.19, -0.02 + si * 0.032);
              rig.joints.chest.add(stud);
            }
          }
          const auraMat = new THREE.MeshBasicMaterial({
            color: 0xc026d3,
            transparent: true,
            opacity: 0.42,
            side: THREE.DoubleSide,
          });
          const aura = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.64, 28), auraMat);
          aura.rotation.x = -Math.PI / 2;
          aura.position.set(0, 0.03, 0.06);
          this.rockAuraRing = aura;
          coder.add(aura);
        } else if (sp.style === 'copper_black') {
          // Sculpted two-tone copper-red & black dyed hair strands on the head joint
          const streakOffsets: Array<[number, number, number, number, number]> = [
            [-0.032, 0.185, 0.035, -0.18, 0.22],
            [0.012, 0.195, 0.042, -0.12, -0.1],
            [0.048, 0.182, 0.028, -0.22, -0.32],
            [-0.055, 0.165, 0.012, -0.15, 0.35],
            [0.028, 0.178, -0.025, 0.14, -0.18],
          ];
          for (const [hx, hy, hz, rx, rz] of streakOffsets) {
            const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.062, 4, 8), copperHairMat);
            lock.position.set(hx, hy, hz);
            lock.rotation.set(rx, 0, rz);
            rig.joints.head.add(lock);
          }
        }

        coder.add(rig.root);
        headNode = rig.joints.head;
        leftArmNode = rig.joints.elbowL;
        rightArmNode = rig.joints.elbowR;
        charRig = rig;
      } else {
        // Lightweight headless fallback for bun test (no DOM canvas)
        headNode = new THREE.Group();
        leftArmNode = new THREE.Group();
        rightArmNode = new THREE.Group();
        coder.add(headNode, leftArmNode, rightArmNode);
      }

      // Ultra-detailed Brushed-Aluminum Ultrabook Laptop resting on their lap
      const laptopPivot = new THREE.Group();
      laptopPivot.position.set(0, 0.26, 0.34);
      const baseDeck = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.018, 0.26), laptopChassis);
      const keyboardWell = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.004, 0.12), laptopDeck);
      keyboardWell.position.set(0, 0.01, -0.02);
      const keyboardGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.1), keyGlowMat);
      keyboardGlow.rotation.x = -Math.PI / 2;
      keyboardGlow.position.set(0, 0.013, -0.02);
      const trackpad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.003, 0.068), laptopDeck);
      trackpad.position.set(0, 0.01, 0.08);
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 8), laptopDeck);
      hinge.rotation.z = Math.PI / 2;
      hinge.position.set(0, 0.012, 0.122);
      const lidGroup = new THREE.Group();
      lidGroup.position.set(0, 0.012, 0.122);
      lidGroup.rotation.x = 0.24;
      const topShell = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.014), laptopChassis);
      topShell.position.set(0, 0.12, 0);
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.365, 0.228, 0.004), laptopBezel);
      bezel.position.set(0, 0.12, -0.008);
      const logoDot = new THREE.Mesh(new THREE.CircleGeometry(0.022, 12), keyGlowMat);
      logoDot.position.set(0, 0.12, 0.008);
      const screenMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: this.codeTex ?? undefined,
      });
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.205), screenMat);
      screen.position.set(0, 0.12, -0.011);
      screen.rotation.y = Math.PI;
      lidGroup.add(topShell, bezel, logoDot, screen);
      laptopPivot.add(baseDeck, keyboardWell, keyboardGlow, trackpad, hinge, lidGroup);
      coder.add(laptopPivot);

      monument.add(coder);
      this.coders.push({ root: coder, head: headNode, laptopPivot, screenMat, leftArm: leftArmNode, rightArm: rightArmNode, charRig });
    }

    this.codersRoot = monument;
    this.group.add(monument);
  }

  isNearCoders(px: number, pz: number): boolean {
    return Math.hypot(px - CODERS_MONUMENT_POS.x, pz - CODERS_MONUMENT_POS.z) < 6.4;
  }

  findNearbyPlaque(px: number, pz: number): HistoricalPlaque | null {
    let closest: HistoricalPlaque | null = null;
    let bestDist = 6.5;
    for (const p of HISTORICAL_PLAQUES) {
      const d = Math.hypot(px - p.x, pz - p.z);
      if (d < bestDist) {
        bestDist = d;
        closest = p;
      }
    }
    return closest;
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
      // Subtle natural forearm typing rotation on elbows (NEVER mutate skinned bone .position!)
      for (let i = 0; i < this.coders.length; i++) {
        const c = this.coders[i];
        c.leftArm.rotation.x = -0.92 + Math.sin(elapsed * 10 + i * 1.7) * 0.055;
        c.rightArm.rotation.x = -0.92 + Math.cos(elapsed * 11 + i * 2.1) * 0.055;
      }
    }
  }

  dispose(): void {
    this.screenTex?.dispose();
    this.codeTex?.dispose();
    for (const tex of this.textures) tex.dispose();
    this.textures = [];
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        if (m.geometry && !m.geometry.userData?.sharedAsset) geos.add(m.geometry);
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => {
            if (!mat.userData?.sharedAsset) mats.add(mat);
          });
        } else if (m.material && !m.material.userData?.sharedAsset) {
          mats.add(m.material);
        }
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    this.group.removeFromParent();
  }
}
