import type { VenueTheme } from '../types';

export type WorldRegion = 'sierra' | 'costa' | 'amazonia' | 'galapagos';

export type SilhouetteKind =
  | 'palace'
  | 'church'
  | 'hill'
  | 'monument'
  | 'crater'
  | 'tree'
  | 'lighthouse'
  | 'block'
  | 'stadium'
  | 'derrick'
  | 'memorial'
  | 'house';

export interface WorldVenue {
  id: VenueTheme;
  name: string;
  region: WorldRegion;
  x: number;
  z: number;
  halfX: number;
  zMin: number;
  zMax: number;
  gate: [number, number];
  water?: boolean;
  silhouette: SilhouetteKind;
}

const venue = (
  id: VenueTheme,
  name: string,
  region: WorldRegion,
  x: number,
  z: number,
  silhouette: SilhouetteKind,
  extent: { halfX?: number; zMin?: number; gate?: [number, number]; water?: boolean } = {},
): WorldVenue => ({
  id,
  name,
  region,
  x,
  z,
  silhouette,
  halfX: extent.halfX ?? 30,
  zMin: extent.zMin ?? -50,
  zMax: extent.water ? 48 : 30,
  gate: extent.gate ?? [0, 36],
  water: extent.water,
});

export const WORLD_VENUES: WorldVenue[] = [
  venue('carondelet', 'Plaza Grande · Carondelet', 'sierra', 0, 0, 'palace', { halfX: 46, zMin: -70 }),
  venue('basilica_quito', 'Basílica del Voto Nacional', 'sierra', 160, -40, 'church', { halfX: 36, zMin: -184, gate: [0, 37] }),
  venue('taller_guayasamin_1950', 'Casa frente a la Basílica', 'sierra', 160, 50, 'house', { zMin: -46 }),
  venue('panecillo_quito', 'El Panecillo', 'sierra', 0, 260, 'hill', { halfX: 80, zMin: -157 }),
  venue('chimbacalle_tren', 'Estación de Chimbacalle', 'sierra', 150, 240, 'block'),
  venue('arbolito_paro', 'Parque El Arbolito', 'sierra', 90, -320, 'memorial'),
  venue('hospital_30s', 'Hospital de la Policía', 'sierra', -140, -30, 'block', { halfX: 32 }),
  venue('quitofest_bicentenario', 'Parque Bicentenario', 'sierra', -150, -200, 'block', { halfX: 32 }),
  venue('estadio_atahualpa_2001', 'Estadio Atahualpa', 'sierra', -20, -240, 'stadium', { halfX: 42, zMin: -72 }),
  venue('escuela_policia', 'Escuela de Policía · Pusuquí', 'sierra', -80, -420, 'memorial'),
  venue('mitad_del_mundo', 'Mitad del Mundo', 'sierra', 20, -600, 'monument', { halfX: 42, zMin: -42 }),
  venue('laguna_quilotoa', 'Laguna del Quilotoa', 'sierra', -230, 640, 'crater', { halfX: 104, zMin: -207 }),
  venue('laguna_yambo_avc', 'Laguna de Yambo', 'sierra', 60, 560, 'memorial', { water: true, gate: [36, 5] }),
  venue('pillaro_diablada', 'Píllaro', 'sierra', 20, 740, 'house'),
  venue('casa_del_arbol_banos', 'Baños · Casa del Árbol', 'sierra', 220, 940, 'tree', { halfX: 50, zMin: -220 }),
  venue('catedral_cuenca', 'Cuenca · Parque Calderón', 'sierra', -40, 1260, 'church', { halfX: 39, zMin: -132 }),
  venue('las_penas_guayaquil', 'Las Peñas · Cerro Santa Ana', 'costa', -700, 820, 'lighthouse', { halfX: 74, zMin: -152 }),
  venue('cruces_guayaquil_1922', 'Av. 9 de Octubre', 'costa', -640, 960, 'block', { halfX: 42, water: true, gate: [48, 5] }),
  venue('malecon_abdala', 'Malecón de Guayaquil', 'costa', -750, 960, 'monument', { halfX: 42, water: true, gate: [48, 5] }),
  venue('feriado_bancario', 'Bulevar Bancario', 'costa', -540, 900, 'block'),
  venue('tc_television', 'Canal X', 'costa', -540, 790, 'block'),
  venue('malvinas_guayaquil', 'Cancha Puerto Sur', 'costa', -640, 1150, 'house'),
  venue('mataje_frontera', 'Esmeraldas · Mataje', 'costa', -620, -700, 'memorial', { halfX: 42, water: true, gate: [48, 5] }),
  venue('lago_agrio', 'Lago Agrio', 'amazonia', 640, -120, 'derrick'),
  venue('galapagos_tortugas', 'Galápagos', 'galapagos', -1450, 300, 'house', { halfX: 42, water: true, gate: [48, 5] }),
];

export const WORLD_BOUNDS = { minX: -1650, maxX: 900, minZ: -850, maxZ: 1450 };

export const ISLAND = { x: -1450, z: 300, radius: 150 };
export const CAUSEWAY = { z: 300, minX: -1340, maxX: -820, halfWidth: 8 };

export const coastX = (z: number): number => -900 + Math.sin(z * 0.006) * 60;

export const gateOf = (v: WorldVenue): [number, number] => [v.x + v.gate[0], v.z + v.gate[1]];

export const WORLD_ROADS: [number, number][][] = [
  [[20, -564], [20, -540], [-20, -500], [-30, -384], [-80, -384], [-90, -340], [-90, -204], [-90, -164], [-90, 6], [-90, 36], [0, 36]],
  [[-90, -204], [-20, -204]],
  [[-90, -164], [-150, -164]],
  [[-90, 6], [-140, 6]],
  [[0, 36], [80, 36], [80, -3], [160, -3]],
  [[80, 36], [80, 86], [160, 86]],
  [[80, -3], [80, -260], [90, -284]],
  [[90, -284], [230, -260], [450, -170], [600, -84], [640, -84]],
  [[0, 36], [100, 60], [100, 276], [150, 276]],
  [[100, 276], [100, 296], [0, 296]],
  [[100, 296], [110, 420], [110, 565], [96, 565]],
  [[110, 565], [110, 776], [20, 776]],
  [[110, 776], [130, 976], [220, 976]],
  [[130, 976], [60, 1080], [40, 1296], [-40, 1296]],
  [[100, 296], [-100, 340], [-100, 400], [-90, 690], [-230, 676]],
  [[-230, 676], [-360, 720], [-480, 760], [-480, 826], [-540, 826]],
  [[-480, 826], [-480, 936], [-540, 936]],
  [[-480, 936], [-480, 965], [-592, 965]],
  [[-592, 965], [-592, 1040], [-640, 1040], [-695, 1040], [-695, 965], [-702, 965]],
  [[-695, 965], [-690, 880], [-700, 856]],
  [[-640, 1040], [-560, 1100], [-560, 1186], [-640, 1186]],
  [[-640, 1186], [-300, 1260], [-120, 1296], [-40, 1296]],
  [[-80, -384], [-120, -384], [-300, -480], [-520, -640], [-540, -695], [-572, -695]],
  [[-700, 856], [-800, 880], [-800, 700], [-800, 300], [-1340, 300], [-1402, 305]],
];
