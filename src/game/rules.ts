import { ERAS } from './eras';
import {
  FREE_SKIN_IDS,
  getDifficultyConfig,
  getPlayerUpgradeModifiers,
} from './skinsAndShop';
import { VENUE_WATER } from './water';
import type {
  ColliderBox,
  DifficultyId,
  PetId,
  PoliticalChoice,
  PoliticalVerdict,
  RegionalClimate,
  RunStats,
  SaveProgress,
  ShopUpgradeId,
  StampRarity,
  VenueTheme,
} from './types';
import { backupSave } from './saveBackup';

export const PLAZA_BOUNDS = {
  minX: -22.5,
  maxX: 22.5,
  minZ: -7.6,
  maxZ: 21.5,
};

export const PLAYER_SPAWN = { x: 0, z: 1.5 };
export const LEADER_POS = { x: 0, z: -5.4 };
export const INFORMANT_POS = { x: -7.8, z: -2.2 };

export const LANDMARK_RELAYS: Partial<Record<VenueTheme, { at: [number, number, number]; seconds: number }[]>> = {
  carondelet: [
    { at: [0, 0.17, 393.95], seconds: 20 },
    { at: [0, 0.17, 387.95], seconds: 8 },
    { at: [-4.5, 3.33, 379.95], seconds: 10 },
    { at: [-3, 6.5, 390.95], seconds: 11 },
    { at: [-20, 6.55, 390.7], seconds: 14 },
  ],
  basilica_quito: [
    { at: [0, 3, -10], seconds: 26 },
    { at: [-10, 3, -37.5], seconds: 16 },
    { at: [-10, 3, -76.5], seconds: 32 },
    { at: [0, 3, -82], seconds: 10 },
    { at: [10, 3, -37.5], seconds: 32 },
  ],
  las_penas_guayaquil: [
    { at: [128.5, 20.34, 449.45], seconds: 30 },
    { at: [118.5, 30, 432.2], seconds: 12 },
    { at: [152, 60.05, 421.95], seconds: 32 },
    { at: [144, 60.05, 416], seconds: 10 },
    { at: [158.25, 72.94, 410.95], seconds: 18 },
  ],
};

// Venue-specific physical colliders so each 3D location has distinct walkable layouts!
const CENTRAL_MONUMENT: ColliderBox = { minX: -3.0, maxX: 3.0, minZ: 8.5, maxZ: 14.5 };

export function getVenueColliders(venue: VenueTheme): ColliderBox[] {
  switch (venue) {
    case 'chimbacalle_tren':
      return [
        { minX: -14.5, maxX: -7.5, minZ: 7.5, maxZ: 12.2 },
        { minX: 7.5, maxX: 13.5, minZ: 9.0, maxZ: 12.6 },
      ];
    case 'cruces_guayaquil_1922':
      return [
        { minX: -22.5, maxX: 22.5, minZ: 15.8, maxZ: 22.0 },
        { minX: -12.5, maxX: -9.5, minZ: 5.5, maxZ: 8.5 },
        { minX: 9.5, maxX: 12.5, minZ: 5.5, maxZ: 8.5 },
      ];
    case 'lago_agrio':
      return [
        { minX: -12.5, maxX: -7.5, minZ: 7.5, maxZ: 12.5 },
        { minX: 7.5, maxX: 12.5, minZ: 7.5, maxZ: 12.5 },
      ];
    case 'laguna_yambo_avc':
      return [
        { minX: -22.5, maxX: -3.2, minZ: 12.8, maxZ: 22.0 },
        { minX: 3.2, maxX: 22.5, minZ: 12.8, maxZ: 22.0 },
      ];
    case 'malecon_abdala':
      return [
        { minX: -22.5, maxX: 22.5, minZ: 16.0, maxZ: 22.0 },
        { minX: -4.2, maxX: 4.2, minZ: 9.5, maxZ: 11.8 },
      ];
    case 'feriado_bancario':
      return [
        CENTRAL_MONUMENT,
        { minX: -14.2, maxX: -11.0, minZ: 4.0, maxZ: 7.2 },
        { minX: 11.0, maxX: 14.2, minZ: 4.0, maxZ: 7.2 },
      ];
    case 'arbolito_paro':
      return [
        { minX: -14.0, maxX: -9.6, minZ: 10.5, maxZ: 14.2 },
        { minX: 9.6, maxX: 14.0, minZ: 10.5, maxZ: 14.2 },
      ];
    case 'mataje_frontera':
      return [
        { minX: -22.5, maxX: -5.4, minZ: 13.5, maxZ: 22.0 },
        { minX: 5.4, maxX: 22.5, minZ: 13.5, maxZ: 22.0 },
      ];
    case 'tc_television':
      return [
        { minX: 11.5, maxX: 17.5, minZ: 7.5, maxZ: 11.8 },
      ];
    case 'quitofest_bicentenario':
      return [
        { minX: -3.2, maxX: 3.2, minZ: 9.8, maxZ: 13.2 },
        { minX: -14.8, maxX: -11.4, minZ: -1.5, maxZ: 1.8 },
        { minX: 11.4, maxX: 14.8, minZ: -1.5, maxZ: 1.8 },
      ];
    case 'malvinas_guayaquil':
      return [
        { minX: -16.8, maxX: -14.2, minZ: 4.5, maxZ: 10.5 },
        { minX: 14.2, maxX: 16.8, minZ: 4.5, maxZ: 10.5 },
        { minX: -2.2, maxX: 2.2, minZ: 13.2, maxZ: 16.0 },
      ];
    case 'estadio_atahualpa_2001':
      return [
        { minX: -22.5, maxX: -20.5, minZ: -8.0, maxZ: 21.5 },
        { minX: 20.5, maxX: 22.5, minZ: -8.0, maxZ: 21.5 },
      ];
    case 'atlanta_1996':
    case 'giro_carapaz_2019':
      // Open oval circuit across the full arena so players & rivals can race freely
      return [];
    case 'bajada_coches_quito':
      // Winding Quito Centro Histórico street circuit (3 colonial blocks with 5.4m+ wide streets & S-chicane!)
      return [
        { minX: -12.5, maxX: -2.6, minZ: 3.8, maxZ: 12.2 },
        { minX: 2.8, maxX: 12.4, minZ: -1.6, maxZ: 4.6 },
        { minX: 4.2, maxX: 12.4, minZ: 10.0, maxZ: 13.0 },
      ];
    case 'cancha_ecuavoley':
      // Central net divides the court at z = 4.5 (player stays on south side z > 5.0)
      return [
        { minX: -12.0, maxX: 12.0, minZ: 3.9, maxZ: 5.1 },
      ];
    case 'pillaro_diablada':
      // Open festival plaza with torch pillars at corners
      return [
        { minX: -16.5, maxX: -14.0, minZ: 1.5, maxZ: 4.0 },
        { minX: 14.0, maxX: 16.5, minZ: 1.5, maxZ: 4.0 },
      ];
    case 'galapagos_tortugas':
      return [
        { minX: -22.5, maxX: 22.5, minZ: 15.8, maxZ: 22.0 },
        { minX: -14.5, maxX: -11.5, minZ: 4.5, maxZ: 7.5 },
        { minX: 11.5, maxX: 14.5, minZ: 4.5, maxZ: 7.5 },
      ];
    case 'taller_guayasamin_1950':
      // Interior colonial de la casa frente a la Basílica (1950): paredes laterales y pedestal central
      return [
        { minX: -22.5, maxX: -17.5, minZ: -8.5, maxZ: 21.5 },
        { minX: 17.5, maxX: 22.5, minZ: -8.5, maxZ: 21.5 },
        { minX: -1.6, maxX: 1.6, minZ: 5.0, maxZ: 8.0 },
      ];
    case 'basilica_quito':
      return [
        { minX: -14.5, maxX: -10.5, minZ: 7.5, maxZ: 11.5 },
        { minX: 10.5, maxX: 14.5, minZ: 7.5, maxZ: 11.5 },
      ];
    case 'panecillo_quito':
      return [
        { minX: -3.2, maxX: 3.2, minZ: 8.5, maxZ: 14.5 },
      ];
    case 'mitad_del_mundo':
    case 'laguna_quilotoa':
    case 'casa_del_arbol_banos':
      // The plaza is open: the monument now stands behind it as a walkable HD landmark.
      return [];
    case 'catedral_cuenca':
      return [
        { minX: -14.5, maxX: -10.5, minZ: 7.5, maxZ: 11.5 },
        { minX: 10.5, maxX: 14.5, minZ: 7.5, maxZ: 11.5 },
      ];
    case 'las_penas_guayaquil':
      return [
        { minX: -22.5, maxX: -10.0, minZ: -8.0, maxZ: 21.5 },
        { minX: 10.0, maxX: 22.5, minZ: -8.0, maxZ: 21.5 },
      ];
    case 'hospital_30s':
      // Open courtyard in center for the 30-S Defense Zone!
      return [
        { minX: -15.5, maxX: -11.8, minZ: 7.5, maxZ: 11.2 },
        { minX: 11.8, maxX: 15.5, minZ: 7.5, maxZ: 11.2 },
      ];
    case 'carondelet':
    case 'gradas_garcia_moreno':
    case 'escuela_policia':
    default:
      return [CENTRAL_MONUMENT];
  }
}

export const PLAZA_COLLIDERS: ColliderBox[] = [CENTRAL_MONUMENT];

export const SAVE_STORAGE_KEY = 'cronicas_carondelet_save_v2';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function createInitialRunStats(
  difficulty: DifficultyId = 'normal',
  unlockedUpgrades: ShopUpgradeId[] = [],
): RunStats {
  const diff = getDifficultyConfig(difficulty);
  const mods = getPlayerUpgradeModifiers(unlockedUpgrades);
  const maxHp = diff.maxHp + mods.bonusMaxHp;
  return {
    hp: maxHp,
    maxHp,
    integridad: 65,
    platica: 120,
    popularidad: 100,
    score: 0,
    corruptChoices: 0,
    honestChoices: 0,
    denunciasLanded: 0,
    elapsedSeconds: 0,
    protestCostModifier: 1.0,
    enemySpeedModifier: 1.0,
    startingAlliesNextEra: 0,
    scandalEnforcersNextEra: 0,
    activeConsequenceLabel: null,
    decisionHistory: [],
  };
}

export function isInsideCollider(x: number, z: number, box: ColliderBox, radius = 0.55): boolean {
  return (
    x > box.minX - radius &&
    x < box.maxX + radius &&
    z > box.minZ - radius &&
    z < box.maxZ + radius
  );
}

/**
 * Returns a guaranteed walkable, unblocked plaza coordinate for any venue
 * (respecting narrow streets like Las Peñas houses, waterfront seawalls, and all colliders).
 */
export function getSafeOutdoorAnchor(
  venue: VenueTheme,
  desiredX: number,
  desiredZ: number,
  margin = 1.35,
): { x: number; z: number } {
  let x = desiredX;
  let z = desiredZ;
  if (venue === 'las_penas_guayaquil') {
    x = clamp(x, -7.8, 7.8);
    z = clamp(z, -4.5, 18.2);
    // The food stall's usual corner lands on the far race checkpoint in this narrow street.
    if (desiredX > 15 && desiredZ > 16) return { x: 4.2, z: 9.4 };
  } else if (venue === 'taller_guayasamin_1950') {
    x = clamp(x, -15.2, 15.2);
    z = clamp(z, -4.2, 18.0);
  }
  if (
    venue === 'cruces_guayaquil_1922' ||
    venue === 'malecon_abdala' ||
    venue === 'galapagos_tortugas'
  ) {
    z = clamp(z, -4.5, 13.8);
  } else if (venue === 'laguna_yambo_avc' || venue === 'mataje_frontera') {
    if (Math.abs(x) > 3.0) {
      z = clamp(z, -4.5, 11.2);
    }
  }
  return resolvePlazaPosition(x, z, margin, venue);
}

export function resolvePlazaPosition(
  x: number,
  z: number,
  radius = 0.65,
  venue: VenueTheme = 'carondelet',
  bounds: typeof PLAZA_BOUNDS = PLAZA_BOUNDS,
  swim = false,
): { x: number; z: number } {
  const water = swim ? VENUE_WATER[venue] : undefined;
  if (water) bounds = { ...bounds, maxZ: water.endZ };
  let rx = clamp(x, bounds.minX + radius, bounds.maxX - radius);
  let rz = clamp(z, bounds.minZ + radius, bounds.maxZ - radius);

  const colliders = water ? [...getVenueColliders(venue).filter((b) => b.maxZ < PLAZA_BOUNDS.maxZ), ...(water.walls ?? [])] : getVenueColliders(venue);
  for (const box of colliders) {
    if (isInsideCollider(rx, rz, box, radius)) {
      const distLeft = Math.abs(rx - (box.minX - radius));
      const distRight = Math.abs(box.maxX + radius - rx);
      const distTop = Math.abs(rz - (box.minZ - radius));
      const distBottom = Math.abs(box.maxZ + radius - rz);
      const minD = Math.min(distLeft, distRight, distTop, distBottom);
      if (minD === distLeft) rx = box.minX - radius;
      else if (minD === distRight) rx = box.maxX + radius;
      else if (minD === distTop) rz = box.minZ - radius;
      else rz = box.maxZ + radius;
    }
  }

  return {
    x: clamp(rx, bounds.minX + radius, bounds.maxX - radius),
    z: clamp(rz, bounds.minZ + radius, bounds.maxZ - radius),
  };
}

export function applyObjectiveReward(
  stats: RunStats,
  eraIndex: number,
  difficulty: DifficultyId = 'normal',
): RunStats {
  const mult = getDifficultyConfig(difficulty).rewardMult;
  const eraBonus = Math.round((120 + eraIndex * 22) * mult);
  const cashGain = Math.round((45 + eraIndex * 8) * mult);
  return {
    ...stats,
    score: stats.score + eraBonus,
    platica: stats.platica + cashGain,
    popularidad: clamp(stats.popularidad + 8, 0, 200),
  };
}

export function applyDenunciaBonus(
  stats: RunStats,
  enemiesHit: number,
  difficulty: DifficultyId = 'normal',
): RunStats {
  if (enemiesHit <= 0) return stats;
  const mult = getDifficultyConfig(difficulty).rewardMult;
  return {
    ...stats,
    score: stats.score + Math.round(enemiesHit * 65 * mult),
    platica: stats.platica + Math.round(enemiesHit * 18 * mult),
    popularidad: clamp(stats.popularidad + enemiesHit * 5, 0, 200),
    denunciasLanded: stats.denunciasLanded + enemiesHit,
  };
}

export function applyPlayerDamage(
  stats: RunStats,
  damage: number,
  platicaLoss: number,
): { nextStats: RunStats; defeated: boolean } {
  const nextHp = Math.max(0, stats.hp - damage);
  const nextStats: RunStats = {
    ...stats,
    hp: nextHp,
    platica: Math.max(0, stats.platica - platicaLoss),
    popularidad: Math.max(0, stats.popularidad - 6),
  };
  return { nextStats, defeated: nextHp <= 0 };
}

export function computeAdjustedActionCost(baseCost: number, protestCostModifier: number): number {
  return Math.max(15, Math.round(baseCost * clamp(protestCostModifier, 0.7, 1.6)));
}

export function applyPoliticalChoice(
  stats: RunStats,
  choice: PoliticalChoice,
  eraIndex: number,
  difficulty: DifficultyId = 'normal',
): RunStats {
  const isHonest = choice.id === 'honest';
  const mult = getDifficultyConfig(difficulty).rewardMult;
  const completionBonus = Math.round((300 + eraIndex * 55) * mult);
  const era = ERAS[eraIndex];

  // Real persistent gameplay consequences for BOTH honest and corrupt decisions:
  // Honest: cheaper civic support, +1 volunteer ally at next chapter start, clears scandal,
  //         but entrenched power increases patrol vigilance (+4% enemy speed).
  // Corrupt: instant cash boost, slightly relaxed power patrols (-3%),
  //          but civic distrust raises support costs (+16%), removes starting allies,
  //          and triggers +1 Scandal/Contraloría enforcer in the next chapter!
  const nextCostMod = isHonest
    ? clamp(Number((stats.protestCostModifier - 0.08).toFixed(2)), 0.7, 1.6)
    : clamp(Number((stats.protestCostModifier + 0.16).toFixed(2)), 0.7, 1.6);

  const nextEnemySpeedMod = isHonest
    ? clamp(Number((stats.enemySpeedModifier + 0.04).toFixed(2)), 0.9, 1.18)
    : clamp(Number((stats.enemySpeedModifier - 0.03).toFixed(2)), 0.9, 1.18);

  const nextAllies = isHonest ? clamp(stats.startingAlliesNextEra + 1, 1, 2) : 0;
  const nextScandal = isHonest ? 0 : clamp(stats.scandalEnforcersNextEra + 1, 1, 2);

  const activeConsequenceLabel = isHonest
    ? `Respaldo Cívico: +${nextAllies} aliado inicial · Marchas ${Math.round(nextCostMod * 100)}% costo · Poder más alerta`
    : `Escándalo Público: +${nextScandal} agente extra · Apoyo al ${Math.round(nextCostMod * 100)}% costo · Sin aliados`;

  const record = {
    eraId: era?.id ?? `era_${eraIndex}`,
    yearLabel: era?.yearLabel ?? '',
    eraTitle: era?.title ?? `Episodio ${eraIndex + 1}`,
    choiceId: choice.id,
    choiceLabel: choice.label,
    consequenceTitle: choice.consequenceTitle,
    consequenceEffect: choice.consequenceEffect,
  };

  return {
    ...stats,
    integridad: clamp(stats.integridad + choice.deltaIntegridad, 0, 100),
    platica: Math.max(0, stats.platica + Math.round(choice.deltaPlatica * mult)),
    popularidad: clamp(stats.popularidad + choice.deltaPopularidad, 0, 200),
    score: stats.score + completionBonus + (isHonest ? 140 : 60),
    honestChoices: stats.honestChoices + (isHonest ? 1 : 0),
    corruptChoices: stats.corruptChoices + (isHonest ? 0 : 1),
    hp: Math.min(stats.maxHp, stats.hp + (isHonest ? 1 : 0)),
    protestCostModifier: nextCostMod,
    enemySpeedModifier: nextEnemySpeedMod,
    startingAlliesNextEra: nextAllies,
    scandalEnforcersNextEra: nextScandal,
    activeConsequenceLabel,
    decisionHistory: [...stats.decisionHistory, record],
  };
}

export function getNextEraIndex(currentIndex: number): number | null {
  if (currentIndex + 1 < ERAS.length) {
    return currentIndex + 1;
  }
  return null;
}

export function computePoliticalVerdict(stats: RunStats): PoliticalVerdict {
  if (stats.integridad >= 72 && stats.honestChoices >= stats.corruptChoices) {
    return {
      rankTitle: 'Defensor Incorruptible de la Memoria',
      headline: 'Sostuviste la dignidad del pueblo ecuatoriano desde 1830 hasta hoy.',
      summary:
        'Elegiste la transparencia, los derechos laborales, la libertad de expresión y la justicia frente a la impunidad, aun cuando el poder redobló la presión.',
      reflection:
        'La historia del Ecuador demuestra que ninguna conquista social llegó sola: la educación laica de Eloy Alfaro, la memoria obrera del 15 de noviembre de 1922 y la búsqueda de verdad de las familias, la prensa libre y las comunidades que defendieron la dignidad existen porque ciudadanos comunes decidieron no guardar silencio. Conocer nuestro pasado es la mejor herramienta para no repetir sus abusos.',
      badgeColor: '#16A34A',
    };
  }
  if (stats.integridad <= 34 || stats.corruptChoices >= 6) {
    return {
      rankTitle: 'Cómplice del Pacto de Impunidad',
      headline: 'Llenaste los bolsillos a cambio de callar la historia y perder la confianza popular.',
      summary:
        'Aceptaste sobornos, salvatajes bancarios y silencios oficiales en momentos decisivos. El dinero creció rápido, pero los escándalos y el descontento ciudadano nunca desaparecieron.',
      reflection:
        'Cuando la corrupción y el encubrimiento se normalizan, el precio siempre lo pagan las familias trabajadoras, los migrantes del feriado bancario y las víctimas sin justicia. Esta historia nos invita a reflexionar: la indiferencia también es una decisión política, y construir un Ecuador más justo empieza por elegir con conciencia todos los días.',
      badgeColor: '#D62828',
    };
  }
  return {
    rankTitle: 'Cronista Crítico del Ecuador',
    headline: 'Recorriste casi dos siglos de luces, crisis y resistencias ciudadanas.',
    summary:
      'Alternaste entre la convicción cívica y concesiones pragmáticas frente a las presiones del poder, descubriendo cuán difícil —y necesario— es sostener la ética pública.',
    reflection:
      'Desde la Constitución de Riobamba en 1830 hasta los desafíos actuales de seguridad, energía y derechos humanos, el Ecuador se ha forjado entre tensiones profundas. Aprender de cada episodio con mirada crítica nos permite exigir instituciones transparentes, proteger a la prensa y defender la vida por encima de cualquier cálculo político.',
    badgeColor: '#1D4ED8',
  };
}

export function createDefaultSave(): SaveProgress {
  return {
    highestEraIndex: 0,
    completedEras: [],
    bestScore: 0,
    walletPlatica: 140,
    selectedSkinId: 'chulla_quiteno',
    unlockedSkins: [...FREE_SKIN_IDS],
    unlockedUpgrades: [],
    difficulty: 'normal',
    muted: false,
    disclaimerAccepted: false,
    graphicsQuality: 'auto',
    eraStars: {},
    foundRelics: [],
    endlessBestWave: 0,
    unlockedAchievements: [],
    dailyCompletedDate: null,
    hapticsEnabled: true,
    fpSensitivity: 1.0,
    shakeStrength: 1,
    reduceFlashes: false,
    neonMode: true,
    musicVolume: 1,
    sfxVolume: 1,
    showMinimap: true,
    tutorialSeen: false,
    selectedPetId: 'none',
    unlockedPets: [],
    ecuavoleyWins: 0,
    cochesBestPlace: null,
    kartColor: '#dc2626',
    kartNumber: 10,
    ecuavoleyTeamName: 'Los del Barrio',
    playerName: '',
    playerProvince: 'Pichincha',
    photoBg: PHOTO_BACKGROUNDS[0],
    passportCreated: false,
    loginStreak: 0,
    lastStreakClaimDate: null,
  };
}

/** Las 24 provincias del Ecuador, para el pasaporte. */
export const ECUADOR_PROVINCES: readonly string[] = [
  'Azuay', 'Bolívar', 'Cañar', 'Carchi', 'Chimborazo', 'Cotopaxi', 'El Oro', 'Esmeraldas',
  'Galápagos', 'Guayas', 'Imbabura', 'Loja', 'Los Ríos', 'Manabí', 'Morona Santiago', 'Napo',
  'Orellana', 'Pastaza', 'Pichincha', 'Santa Elena', 'Santo Domingo de los Tsáchilas',
  'Sucumbíos', 'Tungurahua', 'Zamora Chinchipe',
];

/** Fondos posibles para la foto del pasaporte. */
export const PHOTO_BACKGROUNDS: readonly string[] = ['#dfe8f2', '#ffe680', '#ffc2c2', '#c8f0d2', '#e2d4ff'];

export const PLAYER_NAME_MAX = 18;

/** Limpia el nombre: sin espacios dobles, sin símbolos raros, máximo 18 caracteres. */
export function cleanPlayerName(raw: string): string {
  return raw
    .replace(/[^\p{L}\p{N} .'-]/gu, '')
    .replace(/\s+/g, ' ')
    .trimStart()
    .slice(0, PLAYER_NAME_MAX);
}

/** Nombre para mostrar en cualquier parte del juego. */
export function getPlayerName(save: { playerName: string }): string {
  return save.playerName.trim() || 'Viajero sin nombre';
}

export const DAILY_STREAK_REWARDS = [50, 75, 100, 125, 150, 200, 350] as const;

export function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getDailyStreakStatus(save: SaveProgress): {
  canClaim: boolean;
  nextDayIndex: number; // 0..6
  reward: number;
  currentStreak: number;
} {
  const today = getTodayIsoDate();
  if (save.lastStreakClaimDate === today) {
    const idx = Math.max(0, (save.loginStreak - 1) % DAILY_STREAK_REWARDS.length);
    return {
      canClaim: false,
      nextDayIndex: idx,
      reward: DAILY_STREAK_REWARDS[idx],
      currentStreak: save.loginStreak,
    };
  }
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const continuing = save.lastStreakClaimDate === yesterday;
  const nextStreak = continuing ? save.loginStreak + 1 : 1;
  const nextDayIndex = (nextStreak - 1) % DAILY_STREAK_REWARDS.length;
  return {
    canClaim: true,
    nextDayIndex,
    reward: DAILY_STREAK_REWARDS[nextDayIndex],
    currentStreak: save.loginStreak,
  };
}

export function getRegionalClimate(venue: VenueTheme): RegionalClimate {
  switch (venue) {
    case 'galapagos_tortugas':
      return 'galapagos';
    case 'lago_agrio':
    case 'mataje_frontera':
      return 'amazonia';
    case 'cruces_guayaquil_1922':
    case 'malecon_abdala':
    case 'feriado_bancario':
    case 'tc_television':
    case 'malvinas_guayaquil':
    case 'las_penas_guayaquil':
    case 'cancha_ecuavoley':
      return 'costa';
    default:
      return 'sierra';
  }
}

export function getStampRarity(stars: number): StampRarity {
  if (stars >= 3) return 'oro';
  if (stars >= 2) return 'plata';
  return 'bronce';
}

export function loadSaveProgress(): SaveProgress {
  const fallback = createDefaultSave();
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaveProgress>;
    const unlockedSkins = Array.from(
      new Set([
        ...FREE_SKIN_IDS,
        ...(Array.isArray(parsed.unlockedSkins) ? parsed.unlockedSkins : []),
      ]),
    );
    const unlockedUpgrades = Array.isArray(parsed.unlockedUpgrades)
      ? (parsed.unlockedUpgrades as ShopUpgradeId[])
      : [];
    const difficulty: DifficultyId =
      parsed.difficulty === 'facil' ||
      parsed.difficulty === 'normal' ||
      parsed.difficulty === 'dificil'
        ? parsed.difficulty
        : 'normal';

    return {
      highestEraIndex: clamp(Number(parsed.highestEraIndex) || 0, 0, ERAS.length - 1),
      completedEras: Array.isArray(parsed.completedEras)
        ? parsed.completedEras.filter((n) => typeof n === 'number')
        : [],
      bestScore: Math.max(0, Number(parsed.bestScore) || 0),
      walletPlatica: Number.isFinite(Number(parsed.walletPlatica))
        ? Math.max(0, Number(parsed.walletPlatica))
        : fallback.walletPlatica,
      selectedSkinId:
        typeof parsed.selectedSkinId === 'string' && unlockedSkins.includes(parsed.selectedSkinId)
          ? parsed.selectedSkinId
          : 'chulla_quiteno',
      unlockedSkins,
      unlockedUpgrades,
      difficulty,
      muted: Boolean(parsed.muted),
      disclaimerAccepted: Boolean(parsed.disclaimerAccepted),
      graphicsQuality:
        parsed.graphicsQuality === 'alta' ||
        parsed.graphicsQuality === 'media' ||
        parsed.graphicsQuality === 'auto'
          ? parsed.graphicsQuality
          : 'auto',
      eraStars:
        parsed.eraStars && typeof parsed.eraStars === 'object'
          ? (parsed.eraStars as Record<number, number>)
          : {},
      foundRelics: Array.isArray(parsed.foundRelics)
        ? parsed.foundRelics.filter((r): r is string => typeof r === 'string')
        : [],
      endlessBestWave: Math.max(0, Number(parsed.endlessBestWave) || 0),
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements.filter((a): a is string => typeof a === 'string')
        : [],
      dailyCompletedDate:
        typeof parsed.dailyCompletedDate === 'string' ? parsed.dailyCompletedDate : null,
      hapticsEnabled: parsed.hapticsEnabled !== false,
      fpSensitivity: clamp(Number(parsed.fpSensitivity) || 1.0, 0.5, 2.0),
      shakeStrength:
        typeof parsed.shakeStrength === 'number' ? clamp(parsed.shakeStrength, 0, 1) : 1,
      reduceFlashes: parsed.reduceFlashes === true,
      neonMode: parsed.neonMode !== false,
      musicVolume: typeof parsed.musicVolume === 'number' ? clamp(parsed.musicVolume, 0, 1) : 1,
      sfxVolume: typeof parsed.sfxVolume === 'number' ? clamp(parsed.sfxVolume, 0, 1) : 1,
      showMinimap: parsed.showMinimap !== false,
      tutorialSeen: Boolean(parsed.tutorialSeen),
      selectedPetId:
        parsed.selectedPetId === 'firulais' ||
        parsed.selectedPetId === 'tortuga' ||
        parsed.selectedPetId === 'condor' ||
        parsed.selectedPetId === 'cuy'
          ? (parsed.selectedPetId as PetId)
          : 'none',
      unlockedPets: Array.isArray(parsed.unlockedPets)
        ? parsed.unlockedPets.filter((p): p is PetId =>
            p === 'firulais' || p === 'tortuga' || p === 'condor' || p === 'cuy',
          )
        : [],
      ecuavoleyWins: Math.max(0, Number(parsed.ecuavoleyWins) || 0),
      cochesBestPlace:
        typeof parsed.cochesBestPlace === 'number' && parsed.cochesBestPlace >= 1
          ? parsed.cochesBestPlace
          : null,
      kartColor: typeof parsed.kartColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.kartColor)
        ? parsed.kartColor
        : '#dc2626',
      kartNumber: clamp(Math.round(Number(parsed.kartNumber) || 10), 1, 99),
      ecuavoleyTeamName:
        typeof parsed.ecuavoleyTeamName === 'string' && parsed.ecuavoleyTeamName.trim().length > 0
          ? parsed.ecuavoleyTeamName.trim().slice(0, 18)
          : 'Los del Barrio',
      playerName: typeof parsed.playerName === 'string' ? cleanPlayerName(parsed.playerName) : '',
      playerProvince:
        typeof parsed.playerProvince === 'string' && ECUADOR_PROVINCES.includes(parsed.playerProvince)
          ? parsed.playerProvince
          : 'Pichincha',
      photoBg:
        typeof parsed.photoBg === 'string' && PHOTO_BACKGROUNDS.includes(parsed.photoBg)
          ? parsed.photoBg
          : PHOTO_BACKGROUNDS[0],
      passportCreated: parsed.passportCreated === true,
      loginStreak: Math.max(0, Math.round(Number(parsed.loginStreak) || 0)),
      lastStreakClaimDate:
        typeof parsed.lastStreakClaimDate === 'string' ? parsed.lastStreakClaimDate : null,
    };
  } catch {
    return fallback;
  }
}

export function persistSaveProgress(progress: SaveProgress): void {
  try {
    const json = JSON.stringify(progress);
    window.localStorage.setItem(SAVE_STORAGE_KEY, json);
    backupSave(json);
  } catch {
    // Ignore storage quota / iframe privacy restrictions
  }
}
