import { useCallback, useRef, useState, type MutableRefObject } from 'react';
import type { CarondeletEngine } from '../game/engine/CarondeletEngine';
import { ERAS } from '../game/eras';
import { setHapticsEnabled } from '../game/native';
import { loadSaveProgress, persistSaveProgress } from '../game/rules';
import type { HudSnapshot, SaveProgress } from '../game/types';
import { setVolumes } from '../game/volume';

export function createInitialHud(save: SaveProgress): HudSnapshot {
  const era = ERAS[0];
  return {
    eraId: era.id,
    eraIndex: 0,
    eraCount: ERAS.length,
    yearLabel: era.yearLabel,
    locationLabel: era.locationLabel,
    eraTitle: era.title,
    missionMode: era.missionMode,
    missionModeLabel: era.missionModeLabel,
    difficulty: save.difficulty,
    currencyUnit: era.currencyUnit,
    missionSummary: era.missionSummary,
    objectivesCollected: 0,
    objectivesTotal: era.objectives.length,
    zoneProgress: 0,
    zoneActive: false,
    zoneLabel: null,
    channelProgress: 0,
    channelTargetLabel: null,
    hp: 5,
    maxHp: 5,
    integridad: 65,
    platica: 120,
    walletPlatica: save.walletPlatica,
    popularidad: 100,
    score: 0,
    alliesCount: 0,
    honestChoices: 0,
    corruptChoices: 0,
    protestCostModifier: 1,
    activeConsequenceLabel: null,
    dashReadyRatio: 1,
    denunciaReadyRatio: 1,
    marchReadyRatio: 1,
    megaReadyRatio: 1,
    healReadyRatio: 1,
    nearbyPrompt: null,
    blackoutDark: false,
    isMemorial: Boolean(era.isMemorial),
    cameraMode: 'free',
    comboCount: 0,
    comboTimerRatio: 0,
    stealthAlertRatio: 0,
    speedBoostActive: false,
    ultimateRatio: 0,
    relicFound: false,
    isEndless: false,
    isFreeRoam: false,
    nearBall: false,
    soccerScoreText: null,
    raceProgress: null,
    minimap: null,
    cutscene: null,
    missionTimerSec: null,
    waveInfo: null,
    activeEventBanner: null,
    timingGame: null,
    activeCallout: null,
  };
}

export function useGameProgress(engineRef: MutableRefObject<CarondeletEngine | null>) {
  const [save, setSave] = useState<SaveProgress>(() => loadSaveProgress());
  const saveRef = useRef<SaveProgress>(save);
  saveRef.current = save;

  const commitSave = useCallback(
    (updater: (prev: SaveProgress) => SaveProgress) => {
      const updated = updater(saveRef.current);
      saveRef.current = updated;
      setSave(updated);
      persistSaveProgress(updated);
      setHapticsEnabled(updated.hapticsEnabled);
      setVolumes({ music: updated.musicVolume, sfx: updated.sfxVolume });
      engineRef.current?.setFpSensitivity(updated.fpSensitivity);
      engineRef.current?.setComfort({
        shakeStrength: updated.shakeStrength,
        reduceFlashes: updated.reduceFlashes,
      });
      engineRef.current?.setArcadeCustomization(
        updated.kartColor,
        updated.kartNumber,
        updated.ecuavoleyTeamName,
      );
      engineRef.current?.syncPlayerProfile({
        skinId: updated.selectedSkinId,
        difficulty: updated.difficulty,
        upgrades: updated.unlockedUpgrades,
        walletPlatica: updated.walletPlatica,
        graphicsQuality: updated.graphicsQuality,
      });
    },
    [engineRef],
  );

  return { save, setSave, saveRef, commitSave };
}
