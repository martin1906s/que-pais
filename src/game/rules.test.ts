import assert from 'node:assert/strict';
import test from 'node:test';
import { ERA_GROUPS, ERAS } from './eras';
import { ECUADOR_TRACKS, getTrackDurationSec, HIMNO_NACIONAL_CLIP, historicalAudio } from './historicalAudio';
import { getEraTrackId } from './musicScores';
import { PORTRAIT_ASSETS } from './portraits';
import {
  applyObjectiveReward,
  applyPlayerDamage,
  applyPoliticalChoice,
  computeAdjustedActionCost,
  computePoliticalVerdict,
  createDefaultSave,
  createInitialRunStats,
  getNextEraIndex,
  getStampRarity,
  getVenueColliders,
  INFORMANT_POS,
  isInsideCollider,
  LEADER_POS,
  PLAYER_SPAWN,
  resolvePlazaPosition,
} from './rules';
import {
  DIFFICULTY_CONFIGS,
  ECUADOR_PETS,
  ECUADOR_SKINS,
  FREE_SKIN_IDS,
  getPetBonus,
  purchasePet,
  purchaseSkin,
  purchaseUpgrade,
  SHOP_UPGRADES,
} from './skinsAndShop';

const FORBIDDEN_ALIAS_SUBSTRINGS = [
  'PANA CRIOLLO',
  'MANDATARIO EN EL BALCÓN',
  'ABDALÁ «EL LOCO»',
  'DELEGADO DEL FERIADO',
  'GENERAL FUNDADOR',
  'DON ELOY',
  'ELOY «EL VIEJO LUCHADOR»',
];

test('historical timeline covers 15 standalone Ecuadorian eras, 15 unique 3D venues, and all 5 dynamic mission modes', () => {
  assert.equal(ERAS.length, 28);
  assert.equal(ERA_GROUPS.length, 4);

  const venues = new Set(ERAS.map((e) => e.venue));
  assert.equal(venues.size, 28, 'Every single episode must have its own distinct 3D venue');

  const modes = new Set(ERAS.map((e) => e.missionMode));
  assert.equal(modes.size, 15, 'Campaign must use all 15 dynamic mission modes');
  assert.ok(modes.has('marcha_recoleccion'));
  assert.ok(modes.has('sabotaje_corrupcion'));
  assert.ok(modes.has('encender_protesta'));
  assert.ok(modes.has('escolta_pueblo'));
  assert.ok(modes.has('defender_zona'));

  const defenseZoneEras = ERAS.filter((e) => e.missionMode === 'defender_zona');
  assert.ok(defenseZoneEras.length >= 1, 'At least 1 episode must feature Defense Zone gameplay');
  for (const dzEra of defenseZoneEras) {
    assert.ok(dzEra.defenseZone, `Defense zone spec required for ${dzEra.id}`);
    assert.ok(dzEra.defenseZone.radius >= 3);
    assert.ok(dzEra.defenseZone.durationSec >= 5);
  }

  for (const era of ERAS) {
    assert.ok(PORTRAIT_ASSETS[era.leaderPortrait].src.endsWith('.jpg'));
    assert.ok(PORTRAIT_ASSETS[era.informantPortrait].src.endsWith('.jpg'));
    assert.ok(era.enemies.every((en) => Boolean(en.look)), `${era.id} enemies must have custom per-era looks`);
  }
});

test('all 15 episodes use real historical names, detailed educational summaries, and explicit decision consequences', () => {
  for (const era of ERAS) {
    const namesToCheck = [
      era.leaderName,
      era.informantName,
      ...era.introBeats.map((b) => b.speaker),
      ...era.leaderPreMissionBeats.map((b) => b.speaker),
      ...era.choices.map((c) => c.responseSpeaker),
    ];

    for (const speaker of namesToCheck) {
      const upper = speaker.toUpperCase();
      for (const forbidden of FORBIDDEN_ALIAS_SUBSTRINGS) {
        assert.equal(
          upper.includes(forbidden),
          false,
          `Era ${era.id} still contains alias "${speaker}" matching "${forbidden}"`,
        );
      }
    }

    assert.ok(era.detailedSummary.overview.length > 60, `Overview too short in ${era.id}`);
    assert.ok(era.detailedSummary.causes.length > 40, `Causes too short in ${era.id}`);
    assert.ok(era.detailedSummary.keyFigures.length >= 2, `Key figures missing in ${era.id}`);
    assert.ok(era.detailedSummary.historicalImpact.length > 40, `Impact too short in ${era.id}`);
    assert.ok(era.detailedSummary.reflection.length > 40, `Reflection too short in ${era.id}`);

    for (const choice of era.choices) {
      assert.ok(choice.consequenceTitle.length > 3, `Missing consequenceTitle in ${era.id}`);
      assert.ok(choice.consequenceEffect.length > 12, `Missing consequenceEffect in ${era.id}`);
    }
  }
});

test('offline synthesized audio controller and speech narration initialize cleanly', () => {
  assert.ok(HIMNO_NACIONAL_CLIP.id.length > 0);
  assert.ok(HIMNO_NACIONAL_CLIP.title.length > 0);
  assert.equal(ECUADOR_TRACKS.length, 9);
  const ids = ECUADOR_TRACKS.map((t) => t.id);
  assert.deepEqual(ids, ['himno_nacional', 'alma_en_los_labios', 'danzante_barro', 'diablada_pillaro', 'pasillo_guayas', 'sanjuanito_plaza', 'albazo_chasqui', 'yaravi_memoria', 'marimba_esmeraldas']);
  for (const id of ids) {
    const seconds = getTrackDurationSec(id);
    assert.ok(seconds >= 60 && seconds <= 120, `${id} lasts ${seconds}s`);
  }
  for (const era of ERAS) {
    const trackId = getEraTrackId(era);
    assert.ok(ids.includes(trackId), `${era.id} has no track`);
  }
  historicalAudio.selectTrack('alma_en_los_labios');
  assert.equal(historicalAudio.getState().currentTrackId, 'alma_en_los_labios');
  historicalAudio.selectTrack('himno_nacional');
  const state = historicalAudio.getState();
  assert.equal(state.anthemPlaying, false);
  assert.equal(state.narrating, false);
});

test('all spawn points, objectives, defense zones, and enemies sit clear of venue colliders', () => {
  for (const era of ERAS) {
    const colliders = getVenueColliders(era.venue);
    for (const box of colliders) {
      assert.equal(
        isInsideCollider(PLAYER_SPAWN.x, PLAYER_SPAWN.z, box, 0.55),
        false,
        `Player spawn blocked in ${era.venue}`,
      );
      assert.equal(
        isInsideCollider(LEADER_POS.x, LEADER_POS.z, box, 0.55),
        false,
        `Leader spawn blocked in ${era.venue}`,
      );
      assert.equal(
        isInsideCollider(INFORMANT_POS.x, INFORMANT_POS.z, box, 0.55),
        false,
        `Informant spawn blocked in ${era.venue}`,
      );
      if (era.defenseZone) {
        assert.equal(
          isInsideCollider(era.defenseZone.x, era.defenseZone.z, box, 0.55),
          false,
          `Defense zone center blocked in ${era.venue}`,
        );
      }
      for (const obj of era.objectives) {
        assert.equal(
          isInsideCollider(obj.x, obj.z, box, 0.55),
          false,
          `Objective ${obj.id} in ${era.id} (${era.venue}) overlaps collider`,
        );
      }
      for (const en of era.enemies) {
        assert.equal(
          isInsideCollider(en.x, en.z, box, 0.55),
          false,
          `Enemy ${en.name} in ${era.id} (${era.venue}) overlaps collider`,
        );
      }
    }
  }
});

test('venue collision pushes actors cleanly out of obstacles and bounds', () => {
  const pushedYambo = resolvePlazaPosition(-10, 16, 0.65, 'laguna_yambo_avc');
  assert.ok(pushedYambo.z <= 12.2, 'Player pushed out of Laguna de Yambo deep water');

  const pushedMalvinas = resolvePlazaPosition(-15.5, 7.5, 0.65, 'malvinas_guayaquil');
  assert.ok(
    !isInsideCollider(pushedMalvinas.x, pushedMalvinas.z, getVenueColliders('malvinas_guayaquil')[0], 0.5),
  );
});

test('Ecuadorian base skins, shop outfit purchases, and upgrade purchases work properly', () => {
  assert.equal(FREE_SKIN_IDS.length, 6, 'Must have 6 free traditional Ecuadorian regional skins');
  assert.ok(ECUADOR_SKINS.length >= 10, 'Must include buyable shop outfits too');
  assert.equal(SHOP_UPGRADES.length, 4);

  let save = createDefaultSave();
  save = purchaseSkin(save, 'chola_cuencana');
  assert.equal(save.selectedSkinId, 'chola_cuencana');
  assert.equal(save.walletPlatica, 140);

  save = purchaseUpgrade(save, 'megafono');
  assert.ok(save.unlockedUpgrades.includes('megafono'));
  assert.equal(save.walletPlatica, 20);

  const before = save.walletPlatica;
  save = purchaseSkin(save, 'poncho_soberano');
  assert.equal(save.walletPlatica, before);
  assert.ok(!save.unlockedSkins.includes('poncho_soberano'));

  // C2 Pets & C1 Stamp Rarity
  assert.equal(ECUADOR_PETS.length, 4);
  let petSave = createDefaultSave();
  petSave = purchasePet(petSave, 'firulais');
  assert.equal(petSave.selectedPetId, 'firulais');
  assert.equal(petSave.walletPlatica, 60);
  assert.ok(getPetBonus('firulais').platicaMult > 1);
  assert.equal(getStampRarity(3), 'oro');
  assert.equal(getStampRarity(2), 'plata');
  assert.equal(getStampRarity(1), 'bronce');
});

test('honest AND corrupt political choices create real mechanical consequences and final reflections', () => {
  const base = createInitialRunStats('normal', []);

  // Honest choice lowers protest cost, spawns starting ally next era, and raises regime vigilance slightly
  const afterHonest = applyPoliticalChoice(base, ERAS[0].choices[0], 0, 'normal');
  assert.equal(afterHonest.honestChoices, 1);
  assert.ok(afterHonest.protestCostModifier < 1, 'Honest choice must discount protest actions');
  assert.ok(afterHonest.startingAlliesNextEra >= 1, 'Honest choice must summon a starting ally next era');
  assert.ok(afterHonest.enemySpeedModifier > 1, 'Honest choice must make regime vigilance react faster');
  assert.equal(afterHonest.decisionHistory.length, 1);
  assert.ok(
    computeAdjustedActionCost(50, afterHonest.protestCostModifier) < 50,
    'Adjusted protest cost should be cheaper after honest choice',
  );

  // Corrupt choice raises protest cost, spawns extra scandal enforcers next era, and records history
  const afterCorrupt = applyPoliticalChoice(base, ERAS[0].choices[1], 0, 'normal');
  assert.equal(afterCorrupt.corruptChoices, 1);
  assert.ok(afterCorrupt.protestCostModifier > 1, 'Corrupt choice must make citizen support more expensive');
  assert.ok(afterCorrupt.scandalEnforcersNextEra >= 1, 'Corrupt choice must trigger extra enforcers next era');
  assert.equal(afterCorrupt.decisionHistory.length, 1);
  assert.ok(
    computeAdjustedActionCost(50, afterCorrupt.protestCostModifier) > 50,
    'Adjusted protest cost should be costlier after corrupt choice',
  );

  // Verdict always includes a substantive final educational reflection
  let noble = createInitialRunStats('normal', []);
  for (let i = 0; i < 5; i++) {
    noble = applyPoliticalChoice(noble, ERAS[i].choices[0], i, 'normal');
  }
  const verdict = computePoliticalVerdict(noble);
  assert.equal(verdict.rankTitle, 'Defensor Incorruptible de la Memoria');
  assert.ok(verdict.reflection.length > 80, 'Victory verdict must include a deep educational reflection');
});

test('difficulty levels, defeat at 0 HP, and strict chronological ordering (1830 -> 2025) hold', () => {
  const easyStats = createInitialRunStats('facil', []);
  const hardStats = createInitialRunStats('dificil', ['escudo_pueblo']);
  assert.equal(easyStats.maxHp, DIFFICULTY_CONFIGS.facil.maxHp);
  assert.equal(hardStats.maxHp, DIFFICULTY_CONFIGS.dificil.maxHp + 1);

  const easyReward = applyObjectiveReward(easyStats, 0, 'facil');
  const hardReward = applyObjectiveReward(hardStats, 0, 'dificil');
  assert.ok(hardReward.score > easyReward.score);
  assert.ok(hardReward.platica > easyReward.platica);

  let stats = createInitialRunStats('dificil', []);
  let defeated = false;
  for (let i = 0; i < 4; i++) {
    const res = applyPlayerDamage(stats, 1, 10);
    stats = res.nextStats;
    defeated = res.defeated;
  }
  assert.equal(stats.hp, 0);
  assert.equal(defeated, true);

  assert.equal(getNextEraIndex(0), 1);
  assert.equal(getNextEraIndex(27), null);

  assert.equal(ERAS[0].sortYear, 1830);
  assert.ok(ERAS[ERAS.length - 1].sortYear >= 2024.12);
  for (let i = 1; i < ERAS.length; i++) {
    assert.ok(ERAS[i].sortYear > ERAS[i - 1].sortYear);
    assert.equal(ERAS[i].index, i);
  }
});
