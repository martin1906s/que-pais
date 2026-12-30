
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
    x: 147.6,
    z: -13.5,
  },
  {
    id: 'lore_obra_cotopaxi',
    title: 'Obra: «Atardecer sobre el Cotopaxi»',
    subtitle: 'Paisajismo Andino al Óleo · Sala Oeste',
    fact: 'Inspirada en la tradición paisajista de la Escuela de Bellas Artes de Quito, captura el cono nevado del Cotopaxi teñido de rosa y ámbar mientras la neblina desciende sobre el páramo y la laguna.',
    x: 147.6,
    z: -6.5,
  },
  {
    id: 'lore_obra_basilica',
    title: 'Obra: «Torres de la Basílica»',
    subtitle: 'Nocturno Quiteño · Sala Sur',
    fact: 'Pintada desde los balcones del barrio San Juan frente a la Basílica del Voto Nacional, contrapone la silueta neogótica de sus agujas y rosetón con el resplandor cálido del crepúsculo capitalino.',
    x: 152.5,
    z: -2.4,
  },
  {
    id: 'lore_obra_galapagos',
    title: 'Obra: «Galápagos Turquesa»',
    subtitle: 'Marina Insular · Sala Sur',
    fact: 'Celebra la luz única del archipiélago volcánico: caletas de agua turquesa, basaltos oscuros y siluetas de fauna marina bañadas por el oro del Pacífico ecuatorial.',
    x: 163.5,
    z: -2.4,
  },
  {
    id: 'lore_obra_chakana',
    title: 'Obra: «Chakana y Tejidos de Otavalo»',
    subtitle: 'Geometría Ancestral · Sala Este',
    fact: 'Reinterpreta la cruz escalonada andina (Chakana) y la maestría textil kichwa de Imbabura, entrelazando tintes naturales de cochinilla, añil y nogal en un tapiz de simetría cosmológica.',
    x: 168.4,
    z: -6.5,
  },
  {
    id: 'lore_obra_las_penas',
    title: 'Obra: «Las Peñas y el Río Guayas»',
    subtitle: 'Cromática Costeña · Sala Este',
    fact: 'Retrata las casas de madera pintadas de colores vibrantes que trepan por el Cerro Santa Ana hacia el faro, reflejándose en las aguas doradas del río Guayas al caer la tarde.',
    x: 168.4,
    z: -13.5,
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
