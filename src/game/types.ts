export type GamePhase = 'title' | 'episodes' | 'shop' | 'playing' | 'paused' | 'gameover';

export type GameOutcome = 'none' | 'victory' | 'defeat';

export type DifficultyId = 'facil' | 'normal' | 'dificil';

export type MissionMode =
  | 'marcha_recoleccion'
  | 'encender_protesta'
  | 'sabotaje_corrupcion'
  | 'escolta_pueblo'
  | 'defender_zona'
  | 'sigilo_archivo'
  | 'transmision_ritmo'
  | 'escape_ciudad'
  | 'oleada_resistencia'
  | 'relevo_mensajero'
  | 'partido_gol_2001'
  | 'infinito_plaza'
  | 'marcha_olimpica'
  | 'ciclismo_cumbre'
  | 'tertulia_vasija_1950'
  | 'diablada_ritmo'
  | 'ecuavoley_arcade'
  | 'coches_madera';

export type CameraMode = 'free' | 'first';

export type VehicleGear = 'R' | 1 | 2 | 3 | 4;

export type EnemyArchetype = 'pipon' | 'troll' | 'contraloria';

export type PortraitId =
  | 'hero'
  | 'flores'
  | 'montalvo'
  | 'alfaro'
  | 'obrero'
  | 'general70s'
  | 'showman'
  | 'banquero'
  | 'mandatario'
  | 'indigena'
  | 'periodista'
  | 'defensor'
  | 'musico'
  | 'madre';

export type OnomatopoeiaSfx =
  | 'boom'
  | 'chuta'
  | 'tren'
  | 'billete'
  | 'sirena'
  | 'corte_micro'
  | 'aplauso'
  | 'justicia'
  | 'zas'
  | 'apagon';

export type VenueTheme =
  | 'carondelet'
  | 'gradas_garcia_moreno'
  | 'chimbacalle_tren'
  | 'cruces_guayaquil_1922'
  | 'lago_agrio'
  | 'laguna_yambo_avc'
  | 'malecon_abdala'
  | 'feriado_bancario'
  | 'hospital_30s'
  | 'mataje_frontera'
  | 'arbolito_paro'
  | 'escuela_policia'
  | 'tc_television'
  | 'quitofest_bicentenario'
  | 'malvinas_guayaquil'
  | 'estadio_atahualpa_2001'
  | 'atlanta_1996'
  | 'giro_carapaz_2019'
  | 'galapagos_tortugas'
  | 'basilica_quito'
  | 'panecillo_quito'
  | 'mitad_del_mundo'
  | 'catedral_cuenca'
  | 'laguna_quilotoa'
  | 'las_penas_guayaquil'
  | 'casa_del_arbol_banos'
  | 'taller_guayasamin_1950'
  | 'pillaro_diablada'
  | 'cancha_ecuavoley'
  | 'bajada_coches_quito';

export type PetId = 'none' | 'firulais' | 'tortuga' | 'condor' | 'cuy';
export type PostcardPose = 'saludo' | 'guitarra' | 'gol' | 'baile';
export type StampRarity = 'bronce' | 'plata' | 'oro';
export type RegionalClimate = 'sierra' | 'costa' | 'amazonia' | 'galapagos';

export interface PetSpec {
  id: Exclude<PetId, 'none'>;
  name: string;
  region: string;
  description: string;
  bonusLabel: string;
  price: number;
  accentHex: string;
}

export type EraGroupId =
  | 'republica_1830_1922'
  | 'petroleo_crisis_1972_2000'
  | 'memoria_lucha_2010_2022'
  | 'ecuador_actual_2024_2025';

export interface CharacterLook {
  skinColor: number;
  coatColor: number;
  pantsColor: number;
  shirtColor?: number;
  accentColor: number;
  hatStyle:
    | 'none'
    | 'bicorne'
    | 'sombrero_alfaro'
    | 'military_cap'
    | 'banker_hair'
    | 'sabatina_hair'
    | 'panama'
    | 'beanie'
    | 'police_cap'
    | 'andino'
    | 'cap'
    | 'feather_band'
    | 'hood';
  hatColor: number;
  outfitStyle?: 'jacket' | 'poncho' | 'pollera' | 'guayabera' | 'tunic';
  hairStyle?: 'short' | 'braids' | 'long' | 'curly';
  hairColor?: number;
  hasSash?: boolean;
  hasScarf?: boolean;
  scarfColor?: number;
  /** Necktie colour for suits without a scarf (defaults to a dark accent). */
  tieColor?: number;
  /** Hat ribbon colour (defaults to a dark accent). */
  hatBandColor?: number;
  hasMustache?: boolean;
  mustacheColor?: number;
  hasGlasses?: boolean;
  propType?:
    | 'none'
    | 'scroll'
    | 'briefcase'
    | 'megaphone'
    | 'barrel'
    | 'lantern'
    | 'camera'
    | 'guitar'
    | 'flag_sign'
    | 'shield';
}

export interface SkinSpec {
  id: string;
  name: string;
  region: string;
  description: string;
  price: number; // 0 = base free Ecuadorian skin
  swatchHex: string;
  accentHex: string;
  look: CharacterLook;
}

export type ShopUpgradeId = 'megafono' | 'zapatos_marcha' | 'escudo_pueblo' | 'caja_cacerolas';

export interface ShopUpgradeSpec {
  id: ShopUpgradeId;
  name: string;
  description: string;
  effectBadge: string;
  price: number;
  accentHex: string;
}

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  subtitle: string;
  maxHp: number;
  enemySpeedMult: number;
  attackCooldownMult: number;
  rewardMult: number;
  badgeColor: string;
}

export interface DialogueBeat {
  side: 'left' | 'right';
  speaker: string;
  role: string;
  portraitId: PortraitId;
  quote: string;
  sfxLabel?: string;
  sfxType?: OnomatopoeiaSfx;
  accentHex?: string;
}

export interface PoliticalChoice {
  id: 'honest' | 'corrupt';
  label: string;
  subtitle: string;
  consequenceTitle: string;
  consequenceEffect: string;
  deltaIntegridad: number;
  deltaPlatica: number;
  deltaPopularidad: number;
  responseSpeaker: string;
  responsePortraitId: PortraitId;
  responseQuote: string;
  comicStamp: string;
  sfxLabel: string;
  sfxType: OnomatopoeiaSfx;
}

export interface EraDetailedSummary {
  overview: string;
  causes: string;
  keyFigures: string[];
  historicalImpact: string;
  reflection: string;
}

export interface EraDefenseZoneSpec {
  x: number;
  z: number;
  radius: number;
  durationSec: number;
  label: string;
}

export interface EraObjectiveSpec {
  id: string;
  label: string;
  shortTag: string;
  x: number;
  z: number;
  y?: number;
  at?: [number, number, number];
  color: number;
  shape:
    | 'scroll'
    | 'rail'
    | 'barrel'
    | 'briefcase'
    | 'folder'
    | 'generator'
    | 'camera'
    | 'mic'
    | 'candle'
    | 'barrier'
    | 'citizen';
}

export interface EraEnemySpawn {
  archetype: EnemyArchetype;
  name: string;
  x: number;
  z: number;
  patrolRadius: number;
  look?: CharacterLook;
}

export interface EraDefinition {
  index: number;
  id: string;
  sortYear: number;
  groupId: EraGroupId;
  yearLabel: string;
  locationLabel: string;
  venue: VenueTheme;
  missionMode: MissionMode;
  missionModeLabel: string;
  currencyUnit: string;
  title: string;
  subtitle: string;
  skyHex: number;
  fogHex: number;
  sunHex: number;
  sunIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  isBlackoutEra?: boolean;
  /** Capítulos de memoria cívica en tono sobrio (sin sátira, monedas ni onomatopeyas de cómic) */
  isMemorial?: boolean;
  historicalFact: string;
  detailedSummary: EraDetailedSummary;
  missionSummary: string;
  defenseZone?: EraDefenseZoneSpec;
  introBeats: DialogueBeat[];
  leaderName: string;
  leaderRole: string;
  leaderPortrait: PortraitId;
  leaderLook: CharacterLook;
  leaderPreMissionBeats: DialogueBeat[];
  leaderResolutionPrompt: string;
  choices: [PoliticalChoice, PoliticalChoice];
  informantName: string;
  informantRole: string;
  informantPortrait: PortraitId;
  informantLook: CharacterLook;
  informantBeats: DialogueBeat[][];
  objectives: EraObjectiveSpec[];
  enemies: EraEnemySpawn[];
  difficulty: {
    enemySpeedMult: number;
    attackCooldownMult: number;
    maxConcurrentAttackers: number;
  };
}

export interface DecisionRecord {
  eraId: string;
  yearLabel: string;
  eraTitle: string;
  choiceId: 'honest' | 'corrupt';
  choiceLabel: string;
  consequenceTitle: string;
  consequenceEffect: string;
}

export interface RunStats {
  hp: number;
  maxHp: number;
  integridad: number;
  platica: number;
  popularidad: number;
  score: number;
  corruptChoices: number;
  honestChoices: number;
  denunciasLanded: number;
  elapsedSeconds: number;
  protestCostModifier: number;
  enemySpeedModifier: number;
  startingAlliesNextEra: number;
  scandalEnforcersNextEra: number;
  activeConsequenceLabel: string | null;
  decisionHistory: DecisionRecord[];
}

export interface HudSnapshot {
  eraId: string;
  eraIndex: number;
  eraCount: number;
  yearLabel: string;
  locationLabel: string;
  eraTitle: string;
  missionMode: MissionMode;
  missionModeLabel: string;
  difficulty: DifficultyId;
  currencyUnit: string;
  missionSummary: string;
  objectivesCollected: number;
  objectivesTotal: number;
  zoneProgress: number;
  zoneActive: boolean;
  zoneLabel: string | null;
  channelProgress: number;
  channelTargetLabel: string | null;
  hp: number;
  maxHp: number;
  integridad: number;
  platica: number;
  walletPlatica: number;
  popularidad: number;
  score: number;
  alliesCount: number;
  honestChoices: number;
  corruptChoices: number;
  protestCostModifier: number;
  activeConsequenceLabel: string | null;
  dashReadyRatio: number;
  denunciaReadyRatio: number;
  marchReadyRatio: number;
  megaReadyRatio: number;
  healReadyRatio: number;
  nearbyPrompt: string | null;
  blackoutDark: boolean;
  isMemorial: boolean;
  cameraMode: CameraMode;
  comboCount: number;
  comboTimerRatio: number;
  stealthAlertRatio: number;
  speedBoostActive: boolean;
  ultimateRatio: number; // 0..1
  relicFound: boolean;
  isEndless: boolean;
  isFreeRoam: boolean;
  openWorld?: {
    x: number;
    z: number;
    facing: number;
    venueId: VenueTheme | null;
    visited: VenueTheme[];
    gigTarget?: { x: number; z: number } | null;
    chapaUnits?: Array<{ x: number; z: number; yaw?: number; searching?: boolean }>;
  } | null;
  freeRoamVehicle?: 'foot' | 'bike' | 'kart' | 'taxi' | 'bus' | 'pickup' | 'moto' | 'helicopter' | 'boat';
  vehicleSpeedKmh?: number;
  vehicleGear?: VehicleGear;
  vehicleHealth?: number;
  wanted?: { stars: number; escaping: boolean; reason: string | null } | null;
  radio?: { stationId: string; stationName: string; freq: string; nowPlaying: string; color: string } | null;
  timeOfDay?: { hour: number; clockText: string; label: string; weatherText: string; raining: boolean } | null;
  nearbyPed?: boolean;
  nearbyVehiclePrompt?: string | null;
  nearbyStallPrompt?: string | null;
  nearbyAttractionPrompt?: string | null;
  nearbyChaosPrompt?: string | null;
  nearbyTransitPrompt?: string | null;
  ridingTrole?: boolean;
  ridingMetro?: boolean;
  nearGarage?: boolean;
  nearCoders?: boolean;
  codersRevealing?: boolean;
  nearbyLorePlaque?: { id: string; title: string; subtitle: string; fact: string } | null;
  cinematicCam?: boolean;
  photoMode?: boolean;
  activeRace?: {
    raceId: 'panecillo' | 'malecon' | 'cotopaxi';
    raceName: string;
    checkpointIdx: number;
    totalCheckpoints: number;
    elapsedSec: number;
    bestSec: number | null;
  } | null;
  nearSoapboxStart?: boolean;
  soapboxRace?: {
    active: boolean;
    position: number;
    totalRacers: number;
    checkpointIdx: number;
    totalCheckpoints: number;
    elapsedSec: number;
    bestSec: number | null;
  } | null;
  activeEcuadorEvent?: 'none' | 'carnaval' | 'apagon' | 'ano_viejo';
  viral?: { views: number; live: boolean; comment: string; commentUser: string } | null;
  disasterActive?: boolean;
  slowMoActive?: boolean;
  activeGig?: { title: string; targetName: string; distanceM: number; reward: number; kind?: string } | null;
  nearBall: boolean;
  soccerScoreText: string | null;
  raceProgress: number | null; // 0..1 for marcha_olimpica / ciclismo_cumbre / coches_madera
  raceLabel?: string | null; // e.g. "V2/3 · 1.º/4"
  arcadeScoreText?: string | null; // e.g. "ECUAVÓLEY · 2 - 1"
  ecuavoleyMeta?: {
    playerPts: number;
    cpuPts: number;
    serving: 'player' | 'cpu';
    touches: number;
    targetPts: number;
  } | null;
  weatherLabel?: string | null;
  postcardPose?: PostcardPose | null;
  minimap: {
    px: number;
    pz: number;
    facing: number;
    enemies: Array<{ x: number; z: number }>;
    target: { x: number; z: number } | null;
  } | null;
  cutscene: {
    kind: 'tiktok' | 'gol_2001' | 'intro_dance' | 'story_pan' | 'memorial' | 'musicos_fp';
    shot?: 'player' | 'crowd';
    handle?: string;
    caption: string;
    subtext?: string;
  } | null;
  missionTimerSec: number | null;
  waveInfo: { current: number; total: number; defeated: number; needed: number } | null;
  activeEventBanner: { title: string; color: string; id: number } | null;
  timingGame: {
    active: boolean;
    label: string;
    cursor: number; // 0..1
    zoneStart: number; // 0..1
    zoneEnd: number; // 0..1
    hits: number;
    needed: number;
  } | null;
  activeCallout: { text: string; color: string; id: number; sfxLabel?: string } | null;
}

export interface ActiveDialogue {
  eraId: string;
  kind: 'era_intro' | 'npc_chat' | 'era_decision' | 'era_result';
  title: string;
  subtitle: string;
  yearTag: string;
  locationLabel: string;
  beats: DialogueBeat[];
  historicalNote?: string;
  missionGoal?: string;
  choices?: [PoliticalChoice, PoliticalChoice];
  stamp?: string;
  consequenceTitle?: string;
  consequenceEffect?: string;
  chapterReflection?: string;
  canAdvanceEra?: boolean;
}

export interface PoliticalVerdict {
  rankTitle: string;
  headline: string;
  summary: string;
  reflection: string;
  badgeColor: string;
}

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface SaveProgress {
  highestEraIndex: number;
  completedEras: number[];
  bestScore: number;
  walletPlatica: number;
  selectedSkinId: string;
  unlockedSkins: string[];
  unlockedUpgrades: ShopUpgradeId[];
  difficulty: DifficultyId;
  muted: boolean;
  disclaimerAccepted: boolean;
  graphicsQuality: 'auto' | 'alta' | 'media';
  eraStars: Record<number, number>;
  foundRelics: string[];
  endlessBestWave: number;
  unlockedAchievements: string[];
  dailyCompletedDate: string | null;
  hapticsEnabled: boolean;
  fpSensitivity: number; // 0.6 .. 2.0
  /** Fuerza de la sacudida de cámara, 0 (nada) .. 1 (normal). */
  shakeStrength: number;
  /** Sirenas y luces fijas en vez de parpadear. */
  reduceFlashes: boolean;
  /** Colores vivos en el mundo 3D (filtro «Neón» del modo foto). */
  neonMode: boolean;
  /** Volumen de música y radio, 0..1. */
  musicVolume: number;
  /** Volumen de efectos, voces y motores, 0..1. */
  sfxVolume: number;
  showMinimap: boolean;
  tutorialSeen: boolean;
  selectedPetId: PetId;
  unlockedPets: PetId[];
  ecuavoleyWins: number;
  cochesBestPlace: number | null;
  kartColor: string;
  kartNumber: number;
  ecuavoleyTeamName: string;
  /** Nombre que el jugador escribe en su pasaporte ('' = aún sin nombre). */
  playerName: string;
  /** Provincia de origen del pasaporte. */
  playerProvince: string;
  /** Color de fondo de la foto del pasaporte. */
  photoBg: string;
  /** Ya pasó por «Crea tu pasaporte» (o lo dejó para luego). */
  passportCreated: boolean;
  loginStreak: number;
  lastStreakClaimDate: string | null;
}

export type QuickEmoteId =
  | 'saludo'
  | 'baile'
  | 'bandera'
  | 'marimba'
  | 'salsa'
  | 'diablada'
  | 'gol'
  | 'carioca';
