import type {
  DifficultyConfig,
  DifficultyId,
  PetId,
  PetSpec,
  SaveProgress,
  ShopUpgradeId,
  ShopUpgradeSpec,
  SkinSpec,
} from './types';

export const DIFFICULTY_CONFIGS: Record<DifficultyId, DifficultyConfig> = {
  facil: {
    id: 'facil',
    label: 'Turista',
    subtitle: 'Más aguante y enemigos tranquilos para disfrutar la historia.',
    maxHp: 6,
    enemySpeedMult: 0.78,
    attackCooldownMult: 1.35,
    rewardMult: 1.0,
    badgeColor: '#16A34A',
  },
  normal: {
    id: 'normal',
    label: 'Criollo',
    subtitle: 'Ritmo equilibrado entre protesta, esquive y sátira política.',
    maxHp: 5,
    enemySpeedMult: 1.0,
    attackCooldownMult: 1.0,
    rewardMult: 1.2,
    badgeColor: '#1D4ED8',
  },
  dificil: {
    id: 'dificil',
    label: 'Pueblo Bravo',
    subtitle: 'Enemigos rápidos y más presión; +50% Platica y puntaje.',
    maxHp: 4,
    enemySpeedMult: 1.26,
    attackCooldownMult: 0.78,
    rewardMult: 1.5,
    badgeColor: '#D62828',
  },
};

export const ECUADOR_SKINS: SkinSpec[] = [
  // 6 FREE BASE ECUADORIAN TRADITIONAL & REGIONAL SKINS
  {
    id: 'chulla_quiteno',
    name: 'Chulla Quiteño',
    region: 'Sierra · Quito',
    description: 'Terno de tweed con chaleco y corbata, sombrero de fieltro y bastón con perilla de bronce.',
    price: 0,
    swatchHex: '#2B3346',
    accentHex: '#F4C430',
    look: {
      skinColor: 0xdea982,
      coatColor: 0x2b3346,
      shirtColor: 0xf3ecdc,
      pantsColor: 0x2b3346,
      accentColor: 0xf4c430,
      hatStyle: 'panama',
      hatColor: 0x1d1d21,
      hatBandColor: 0x0f0f12,
      tieColor: 0x16161a,
      outfitStyle: 'jacket',
      hairStyle: 'short',
      hairColor: 0x221914,
    },
  },
  {
    id: 'otavaleno',
    name: 'Poncho Otavaleño',
    region: 'Sierra Norte · Imbabura',
    description: 'Poncho azul índigo tejido a mano, pantalón blanco y sombrero andino.',
    price: 0,
    swatchHex: '#1E3A8A',
    accentHex: '#F59E0B',
    look: {
      skinColor: 0xd1946a,
      coatColor: 0x1e3a8a,
      shirtColor: 0xffffff,
      pantsColor: 0xf5f5f4,
      accentColor: 0xf59e0b,
      hatStyle: 'andino',
      hatColor: 0x2b211a,
      outfitStyle: 'poncho',
      hairStyle: 'braids',
      hairColor: 0x141210,
    },
  },
  {
    id: 'montubio',
    name: 'Montubio Costeño',
    region: 'Costa · Manabí & Los Ríos',
    description: 'Guayabera blanca fresca, pañuelo rojo al cuello y sombrero costeño.',
    price: 0,
    swatchHex: '#F8FAFC',
    accentHex: '#DC2626',
    look: {
      skinColor: 0xcf9169,
      coatColor: 0xf8fafc,
      shirtColor: 0xf8fafc,
      pantsColor: 0x4b3b2b,
      accentColor: 0xdc2626,
      hatStyle: 'panama',
      hatColor: 0xecd8ad,
      outfitStyle: 'guayabera',
      hairStyle: 'short',
      hairColor: 0x1f1712,
      hasScarf: true,
      scarfColor: 0xdc2626,
      hasMustache: true,
      mustacheColor: 0x1f1712,
    },
  },
  {
    id: 'chola_cuencana',
    name: 'Chola Cuencana',
    region: 'Austro · Azuay',
    description: 'Pollera carmesí con bordado dorado, blusa blanca, trenzas y toquilla.',
    price: 0,
    swatchHex: '#BE123C',
    accentHex: '#F4C430',
    look: {
      skinColor: 0xdfa984,
      coatColor: 0xfefce8,
      shirtColor: 0xffffff,
      pantsColor: 0xbe123c,
      accentColor: 0xf4c430,
      hatStyle: 'panama',
      hatColor: 0xfbf4e2,
      outfitStyle: 'pollera',
      hairStyle: 'braids',
      hairColor: 0x191310,
      hasScarf: true,
      scarfColor: 0x1d4ed8,
    },
  },
  {
    id: 'guayaco',
    name: 'Porteño Guayaco',
    region: 'Costa · Guayaquil',
    description: 'Guayabera celeste albiceleste, gorra urbana y energía del puerto.',
    price: 0,
    swatchHex: '#0284C7',
    accentHex: '#FFFFFF',
    look: {
      skinColor: 0xc98b63,
      coatColor: 0x0284c7,
      shirtColor: 0xffffff,
      pantsColor: 0x1e293b,
      accentColor: 0xf8fafc,
      hatStyle: 'cap',
      hatColor: 0x0369a1,
      outfitStyle: 'guayabera',
      hairStyle: 'curly',
      hairColor: 0x181412,
    },
  },
  {
    id: 'amazonico',
    name: 'Guardián Amazónico',
    region: 'Amazonía · Yasuní & Napo',
    description: 'Túnica verde selva con tejido ceremonial ocre y vincha artesanal.',
    price: 0,
    swatchHex: '#15803D',
    accentHex: '#EA580C',
    look: {
      skinColor: 0xc7885e,
      coatColor: 0x15803d,
      shirtColor: 0xfde68a,
      pantsColor: 0x3f2e21,
      accentColor: 0xea580c,
      hatStyle: 'feather_band',
      hatColor: 0xdc2626,
      outfitStyle: 'tunic',
      hairStyle: 'long',
      hairColor: 0x14100d,
    },
  },

  // 4 BUYABLE SHOP OUTFITS (UNLOCKED WITH EARNED PLATICA)
  {
    id: 'protesta_urbana',
    name: 'Líder de Marcha',
    region: 'Tienda · Resistencia',
    description: 'Chaqueta de protesta con pañuelo amarillo y bandera ciudadana.',
    price: 160,
    swatchHex: '#14161F',
    accentHex: '#F4C430',
    look: {
      skinColor: 0xd9a17b,
      coatColor: 0x1f2937,
      shirtColor: 0xf4c430,
      pantsColor: 0x111827,
      accentColor: 0xf4c430,
      hatStyle: 'beanie',
      hatColor: 0xd62828,
      outfitStyle: 'jacket',
      hairStyle: 'short',
      hairColor: 0x1a1411,
      hasScarf: true,
      scarfColor: 0xf4c430,
      propType: 'megaphone',
    },
  },
  {
    id: 'alfarista_gala',
    name: 'Casaca Alfarista',
    region: 'Tienda · Histórico',
    description: 'Uniforme liberal azul y oro con sombrero de ala ancha del Viejo Luchador.',
    price: 240,
    swatchHex: '#1E3A8A',
    accentHex: '#D62828',
    look: {
      skinColor: 0xdfb18e,
      coatColor: 0x1e3a8a,
      shirtColor: 0xffffff,
      pantsColor: 0x172554,
      accentColor: 0xf4c430,
      hatStyle: 'sombrero_alfaro',
      hatColor: 0x18181b,
      outfitStyle: 'jacket',
      hasSash: true,
    },
  },
  {
    id: 'rockero_quitofest',
    name: 'Rockero QuitoRock',
    region: 'Tienda · Cultura Libre',
    description: 'Chaqueta negra rebelde, gafas oscuras y guitarra que nadie puede silenciar.',
    price: 300,
    swatchHex: '#7C2D12',
    accentHex: '#FACC15',
    look: {
      skinColor: 0xdea982,
      coatColor: 0x18181b,
      shirtColor: 0xd62828,
      pantsColor: 0x27272a,
      accentColor: 0xfacc15,
      hatStyle: 'beanie',
      hatColor: 0x18181b,
      outfitStyle: 'jacket',
      hairStyle: 'long',
      hairColor: 0x141212,
      hasGlasses: true,
      propType: 'guitar',
    },
  },
  {
    id: 'poncho_soberano',
    name: 'Poncho del Pueblo Soberano',
    region: 'Tienda · Edición Dorada',
    description: 'Poncho ceremonial dorado y esmeralda tejido por las 4 regiones del Ecuador.',
    price: 420,
    swatchHex: '#CA8A04',
    accentHex: '#16A34A',
    look: {
      skinColor: 0xd69b72,
      coatColor: 0xd97706,
      shirtColor: 0xfefce8,
      pantsColor: 0x14532d,
      accentColor: 0xfde047,
      hatStyle: 'andino',
      hatColor: 0x14161f,
      outfitStyle: 'poncho',
      hairStyle: 'braids',
      hairColor: 0x14100d,
      hasScarf: true,
      scarfColor: 0x16a34a,
    },
  },
  {
    id: 'futbolista_2001',
    name: 'Futbolista Retro 2001',
    region: 'Quito · Clasificación 2001',
    description: 'Camiseta amarilla clásica, pantaloneta azul y garra tricolor de aquella tarde inolvidable.',
    price: 180,
    swatchHex: '#FACC15',
    accentHex: '#1D4ED8',
    look: {
      skinColor: 0x8d5524,
      coatColor: 0xfacc15,
      shirtColor: 0xfacc15,
      pantsColor: 0x1d4ed8,
      accentColor: 0xdc2626,
      hatStyle: 'none',
      hatColor: 0x1d4ed8,
      outfitStyle: 'guayabera',
    },
  },
  {
    id: 'ciclista_rosa',
    name: 'Ciclista Rosa 2019',
    region: 'Carchi · Gran Vuelta',
    description: 'La histórica camiseta rosa de la montaña con gorra ligera para escalar cualquier cumbre.',
    price: 220,
    swatchHex: '#EC4899',
    accentHex: '#111827',
    look: {
      skinColor: 0xc68652,
      coatColor: 0xec4899,
      shirtColor: 0xec4899,
      pantsColor: 0x111827,
      accentColor: 0xfacc15,
      hatStyle: 'cap',
      hatColor: 0xec4899,
      outfitStyle: 'guayabera',
    },
  },
  {
    id: 'cientifico_galapagos',
    name: 'Científico Galápagos',
    region: 'Islas Galápagos · Conservación',
    description: 'Chaqueta de campo color arena, pantalón oliva y sombrero de paja para explorar las islas.',
    price: 200,
    swatchHex: '#D6B88D',
    accentHex: '#15803D',
    look: {
      skinColor: 0xd9a17b,
      coatColor: 0xd6b88d,
      shirtColor: 0xf4f4f0,
      pantsColor: 0x3f6212,
      accentColor: 0x15803d,
      hatStyle: 'panama',
      hatColor: 0xf0e4c8,
      outfitStyle: 'jacket',
    },
  },
  {
    id: 'diablo_huma',
    name: 'Diablo Huma',
    region: 'Sierra Norte · Inti Raymi',
    description: 'Traje festivo andino con la icónica máscara multicolor de doce puntas y espíritu danzante.',
    price: 260,
    swatchHex: '#DC2626',
    accentHex: '#10B981',
    look: {
      skinColor: 0x1e1b4b,
      coatColor: 0xdc2626,
      shirtColor: 0xfacc15,
      pantsColor: 0xf4f4f0,
      accentColor: 0x10b981,
      hatStyle: 'none',
      hatColor: 0xdc2626,
      outfitStyle: 'poncho',
    },
  },
  {
    id: 'leyenda_tricolor',
    name: 'Leyenda Tricolor ★',
    region: 'Secreta · 10 Reliquias o 25 ★',
    description: 'Traje dorado especial reservado para cronistas legendarios del Ecuador.',
    price: 9999,
    swatchHex: '#FACC15',
    accentHex: '#FFFFFF',
    look: {
      skinColor: 0xd9a17b,
      coatColor: 0xfacc15,
      shirtColor: 0xffffff,
      pantsColor: 0x1e3a8a,
      accentColor: 0xdc2626,
      hatStyle: 'panama',
      hatColor: 0xfef08a,
      outfitStyle: 'jacket',
      hasSash: true,
      hasScarf: true,
      scarfColor: 0xdc2626,
    },
  },
];

export const SHOP_UPGRADES: ShopUpgradeSpec[] = [
  {
    id: 'megafono',
    name: 'Megáfono del Pueblo',
    description: 'Amplifica tu Denuncia y Cacerolazo para aturdir corruptos desde más lejos.',
    effectBadge: '+35% alcance de Voz',
    price: 120,
    accentHex: '#1D4ED8',
  },
  {
    id: 'zapatos_marcha',
    name: 'Botas de Marcha',
    description: 'Corre más ágil en las calles y recarga el Pique más rápido.',
    effectBadge: '+16% velocidad',
    price: 150,
    accentHex: '#16A34A',
  },
  {
    id: 'escudo_pueblo',
    name: 'Aguante Comunitario',
    description: 'La solidaridad barrial te otorga un corazón extra permanente al iniciar cada misión.',
    effectBadge: '+1 Aguante máx.',
    price: 180,
    accentHex: '#D62828',
  },
  {
    id: 'caja_cacerolas',
    name: 'Red de Cacerolazo',
    description: 'Abarata Convocar Marcha y Cacerolazo y reduce su recarga.',
    effectBadge: '-30% costo apoyo',
    price: 210,
    accentHex: '#CA8A04',
  },
];

export const FREE_SKIN_IDS: string[] = ECUADOR_SKINS.filter((s) => s.price === 0).map((s) => s.id);

export function getSkinById(id: string): SkinSpec {
  return ECUADOR_SKINS.find((s) => s.id === id) ?? ECUADOR_SKINS[0];
}

export function getDifficultyConfig(id: DifficultyId): DifficultyConfig {
  return DIFFICULTY_CONFIGS[id] ?? DIFFICULTY_CONFIGS.normal;
}

export function getSkinPassive(skinId: string): {
  label: string;
  speedMult: number;
  dashCdMult: number;
  radiusMult: number;
  bonusHp: number;
  ultGainMult: number;
} {
  switch (skinId) {
    case 'chulla_quiteno':
      return { label: 'Pique -22% recarga', speedMult: 1.0, dashCdMult: 0.78, radiusMult: 1.0, bonusHp: 0, ultGainMult: 1.0 };
    case 'otavaleno':
      return { label: 'Voz +20% alcance', speedMult: 1.0, dashCdMult: 1.0, radiusMult: 1.2, bonusHp: 0, ultGainMult: 1.0 };
    case 'montubio':
      return { label: '+12% velocidad', speedMult: 1.12, dashCdMult: 1.0, radiusMult: 1.0, bonusHp: 0, ultGainMult: 1.0 };
    case 'chola_cuencana':
      return { label: '+1 Aguante máx.', speedMult: 1.0, dashCdMult: 1.0, radiusMult: 1.0, bonusHp: 1, ultGainMult: 1.0 };
    case 'futbolista_2001':
      return { label: '+8% vel · Pique -25%', speedMult: 1.08, dashCdMult: 0.75, radiusMult: 1.0, bonusHp: 0, ultGainMult: 1.05 };
    case 'ciclista_rosa':
      return { label: '+14% velocidad', speedMult: 1.14, dashCdMult: 0.9, radiusMult: 1.0, bonusHp: 0, ultGainMult: 1.0 };
    case 'cientifico_galapagos':
      return { label: 'Voz +25% · Ulti +15%', speedMult: 1.0, dashCdMult: 1.0, radiusMult: 1.25, bonusHp: 0, ultGainMult: 1.15 };
    case 'diablo_huma':
      return { label: '+10% vel · Voz +15%', speedMult: 1.10, dashCdMult: 0.88, radiusMult: 1.15, bonusHp: 0, ultGainMult: 1.1 };
    case 'leyenda_tricolor':
      return { label: '+15% vel · +1 HP · +30% Ulti', speedMult: 1.15, dashCdMult: 0.78, radiusMult: 1.18, bonusHp: 1, ultGainMult: 1.3 };
    default:
      return { label: 'Ulti +20% carga', speedMult: 1.05, dashCdMult: 0.92, radiusMult: 1.06, bonusHp: 0, ultGainMult: 1.2 };
  }
}

export function getPlayerUpgradeModifiers(unlockedUpgrades: ShopUpgradeId[]) {
  const has = (id: ShopUpgradeId) => unlockedUpgrades.includes(id);
  return {
    denunciaRadiusMult: has('megafono') ? 1.35 : 1.0,
    moveSpeedMult: has('zapatos_marcha') ? 1.16 : 1.0,
    dashCooldownMult: has('zapatos_marcha') ? 0.78 : 1.0,
    bonusMaxHp: has('escudo_pueblo') ? 1 : 0,
    protestCostMult: has('caja_cacerolas') ? 0.7 : 1.0,
    protestCooldownMult: has('caja_cacerolas') ? 0.72 : 1.0,
  };
}

export function purchaseSkin(save: SaveProgress, skinId: string): SaveProgress {
  const skin = ECUADOR_SKINS.find((s) => s.id === skinId);
  if (!skin) return save;
  if (save.unlockedSkins.includes(skinId) || skin.price === 0) {
    return {
      ...save,
      selectedSkinId: skinId,
      unlockedSkins: save.unlockedSkins.includes(skinId)
        ? save.unlockedSkins
        : [...save.unlockedSkins, skinId],
    };
  }
  if (save.walletPlatica < skin.price) return save;
  return {
    ...save,
    walletPlatica: save.walletPlatica - skin.price,
    unlockedSkins: [...save.unlockedSkins, skinId],
    selectedSkinId: skinId,
  };
}

export const ECUADOR_PETS: PetSpec[] = [
  {
    id: 'firulais',
    name: 'Firulais Quiteño',
    region: 'Sierra · Quito',
    description: 'Perrito fiel con pañuelo tricolor que te sigue por cada plaza.',
    bonusLabel: '+15% Platica en objetivos',
    price: 80,
    accentHex: '#FACC15',
  },
  {
    id: 'cuy',
    name: 'Cuy Tricolor',
    region: 'Sierra · Andes',
    description: 'Cuy veloz con bufanda ecuatoriana que corre dando saltitos.',
    bonusLabel: '+10% velocidad y pique ágil',
    price: 120,
    accentHex: '#FB923C',
  },
  {
    id: 'tortuga',
    name: 'Tortuga de Galápagos',
    region: 'Insular · Galápagos',
    description: 'Tortuga bebé gigante que te brinda resistencia ancestral.',
    bonusLabel: '+1 Aguante máximo',
    price: 160,
    accentHex: '#22C55E',
  },
  {
    id: 'condor',
    name: 'Cóndor Andino',
    region: 'Cordillera de los Andes',
    description: 'Sobrevuela en círculos sobre ti y potencia tu grito de protesta.',
    bonusLabel: '+22% alcance de VOZ',
    price: 220,
    accentHex: '#38BDF8',
  },
];

export function getPetBonus(petId: PetId): {
  platicaMult: number;
  speedMult: number;
  dashCdMult: number;
  bonusHp: number;
  voiceRadiusMult: number;
} {
  switch (petId) {
    case 'firulais':
      return { platicaMult: 1.15, speedMult: 1.0, dashCdMult: 1.0, bonusHp: 0, voiceRadiusMult: 1.0 };
    case 'cuy':
      return { platicaMult: 1.0, speedMult: 1.1, dashCdMult: 0.85, bonusHp: 0, voiceRadiusMult: 1.0 };
    case 'tortuga':
      return { platicaMult: 1.0, speedMult: 1.0, dashCdMult: 1.0, bonusHp: 1, voiceRadiusMult: 1.0 };
    case 'condor':
      return { platicaMult: 1.0, speedMult: 1.0, dashCdMult: 1.0, bonusHp: 0, voiceRadiusMult: 1.22 };
    default:
      return { platicaMult: 1.0, speedMult: 1.0, dashCdMult: 1.0, bonusHp: 0, voiceRadiusMult: 1.0 };
  }
}

export function purchasePet(save: SaveProgress, petId: PetId): SaveProgress {
  if (petId === 'none') {
    return { ...save, selectedPetId: 'none' };
  }
  const pet = ECUADOR_PETS.find((p) => p.id === petId);
  if (!pet) return save;
  if (save.unlockedPets.includes(petId)) {
    return { ...save, selectedPetId: petId };
  }
  if (save.walletPlatica < pet.price) return save;
  return {
    ...save,
    walletPlatica: save.walletPlatica - pet.price,
    unlockedPets: [...save.unlockedPets, petId],
    selectedPetId: petId,
  };
}

export function purchaseUpgrade(save: SaveProgress, upgradeId: ShopUpgradeId): SaveProgress {
  const upg = SHOP_UPGRADES.find((u) => u.id === upgradeId);
  if (!upg || save.unlockedUpgrades.includes(upgradeId)) return save;
  if (save.walletPlatica < upg.price) return save;
  return {
    ...save,
    walletPlatica: save.walletPlatica - upg.price,
    unlockedUpgrades: [...save.unlockedUpgrades, upgradeId],
  };
}
