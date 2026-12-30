import { RotateCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AchievementsModal } from './components/AchievementsModal';
import { ArcadeModal } from './components/ArcadeModal';
import { ComicDialogueModal } from './components/ComicDialogueModal';
import { DailyStreakModal } from './components/DailyStreakModal';
import { EpisodeAccordionScreen } from './components/EpisodeAccordionScreen';
import { GameHud } from './components/GameHud';
import { HistoricalSummaryDrawer } from './components/HistoricalSummaryDrawer';
import { HowToPlayModal } from './components/HowToPlayModal';
import { LegalDisclaimerModal } from './components/LegalDisclaimerModal';
import { PassportModal } from './components/PassportModal';
import { PassportSetupModal } from './components/PassportSetupModal';
import { SettingsModal } from './components/SettingsModal';
import { ShopWardrobeScreen } from './components/ShopWardrobeScreen';
import { StampAlbumModal } from './components/StampAlbumModal';
import { StatusModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import { ACHIEVEMENTS } from './game/achievements';
import { CarondeletEngine } from './game/engine/CarondeletEngine';
import { ERAS } from './game/eras';
import { historicalAudio } from './game/historicalAudio';
import { exitNativeApp, initNativeShell, setHapticsEnabled } from './game/native';
import { closeTopOverlay } from './components/ui';
import {
  createDefaultSave,
  createInitialRunStats,
  getDailyStreakStatus,
  getTodayIsoDate,
  loadSaveProgress,
  persistSaveProgress,
} from './game/rules';
import { purchasePet, purchaseSkin, purchaseUpgrade } from './game/skinsAndShop';
import type {
  ActiveDialogue,
  DifficultyId,
  GameOutcome,
  GamePhase,
  HudSnapshot,
  OnomatopoeiaSfx,
  PetId,
  PoliticalChoice,
  PostcardPose,
  QuickEmoteId,
  RunStats,
  SaveProgress,
  ShopUpgradeId,
  VehicleGear,
  VenueTheme,
} from './game/types';
import { setVolumes } from './game/volume';

function createInitialHud(save: SaveProgress): HudSnapshot {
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

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CarondeletEngine | null>(null);

  const [save, setSave] = useState<SaveProgress>(() => loadSaveProgress());
  const [phase, setPhase] = useState<GamePhase>('title');
  const [outcome, setOutcome] = useState<GameOutcome>('none');
  const [eraIndex, setEraIndex] = useState<number>(0);
  const [stats, setStats] = useState<RunStats>(() =>
    createInitialRunStats(save.difficulty, save.unlockedUpgrades),
  );
  const [hud, setHud] = useState<HudSnapshot>(() => createInitialHud(save));
  const [dialogue, setDialogue] = useState<ActiveDialogue | null>(null);
  const [muted, setMuted] = useState<boolean>(() => save.muted);
  const [summaryEraId, setSummaryEraId] = useState<string | null>(null);
  const [legalOpen, setLegalOpen] = useState<boolean>(() => !save.disclaimerAccepted);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [arcadeOpen, setArcadeOpen] = useState(false);
  const [arcadeTutorialMode, setArcadeTutorialMode] = useState<'ecuavoley' | 'coches' | null>(null);
  const [albumOpen, setAlbumOpen] = useState(false);
  const [passportOpen, setPassportOpen] = useState(false);
  /** «Crea tu pasaporte»: al empezar un juego nuevo (tras el aviso legal) o al editar. */
  const [passportSetup, setPassportSetup] = useState<'create' | 'edit' | null>(() =>
    save.disclaimerAccepted && !save.passportCreated ? 'create' : null,
  );
  const [streakOpen, setStreakOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [sceneLoading, setSceneLoading] = useState(true);

  // 5.1 Fast 10-second first impression: don't block gameplay with a forced tutorial modal on first tap.
  // Players can still open HowToPlayModal anytime via the '?' button in TitleScreen or GameHud.
  /** Cambia en cada partida con combate para volver a mostrar el recordatorio de dificultad. */
  const [photoRequest, setPhotoRequest] = useState(0);
  const phaseRef = useRef<GamePhase>(phase);
  phaseRef.current = phase;

  const saveRef = useRef<SaveProgress>(save);
  saveRef.current = save;
  const hudEraIdRef = useRef<string>(ERAS[0].id);
  hudEraIdRef.current = hud.eraId;

  // Every chapter opens with its newspaper summary; the game waits until the player presses "Jugar".
  const summaryShownForRef = useRef<string | null>(null);
  const summaryAutoPausedRef = useRef(false);
  useEffect(() => {
    if (phase !== 'playing') {
      if (phase === 'title' || phase === 'episodes') summaryShownForRef.current = null;
      return;
    }
    // Free roam, endless, daily and arcade minigames are not chapters: no summary, no auto-pause.
    if (!engineRef.current?.isStoryRun() || summaryShownForRef.current === hud.eraId) return;
    summaryShownForRef.current = hud.eraId;
    summaryAutoPausedRef.current = true;
    engineRef.current?.setPaused(true);
    setSummaryEraId(hud.eraId);
  }, [phase, hud.eraId, hud.isFreeRoam]);

  const commitSave = useCallback((updater: (prev: SaveProgress) => SaveProgress) => {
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
  }, []);

  useEffect(() => {
    document.body.dataset.state = phase;
  }, [phase]);

  useEffect(() => {
    document.documentElement.classList.toggle('neon', save.neonMode);
  }, [save.neonMode]);

  // Mount isolated Three.js engine once (deferred by one animation frame so Legal/Title UI is immediately clickable)
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    let disposed = false;
    let engine: CarondeletEngine | null = null;
    const rafId = requestAnimationFrame(() => {
      if (disposed || !canvasMountRef.current) return;
      const initial = saveRef.current;
      engine = new CarondeletEngine(
      mountEl,
      {
        onPhaseChange: (nextPhase, nextOutcome, nextStats, nextEra) => {
          document.body.dataset.state = nextPhase;
          setPhase(nextPhase);
          setOutcome(nextOutcome);
          setStats(nextStats);
          setEraIndex(nextEra);

          if (nextStats.score > saveRef.current.bestScore) {
            const updated: SaveProgress = {
              ...saveRef.current,
              bestScore: Math.round(nextStats.score),
            };
            saveRef.current = updated;
            setSave(updated);
            persistSaveProgress(updated);
          }
        },
        onHudUpdate: (nextHud) => {
          setHud(nextHud);
        },
        onDialogueChange: (nextDialogue) => {
          setDialogue(nextDialogue);
        },
        onProgressUnlock: (completedEra, score, stars = 1) => {
          const prev = saveRef.current;
          const completedEras = prev.completedEras.includes(completedEra)
            ? prev.completedEras
            : [...prev.completedEras, completedEra];
          const prevStars = prev.eraStars[completedEra] ?? 0;
          const nextStars = { ...prev.eraStars, [completedEra]: Math.max(prevStars, stars) };
          const totalStars = Object.values(nextStars).reduce((a, b) => a + b, 0);
          const unlockedSkins =
            (totalStars >= 25 || prev.foundRelics.length >= 10) && !prev.unlockedSkins.includes('leyenda_tricolor')
              ? [...prev.unlockedSkins, 'leyenda_tricolor']
              : prev.unlockedSkins;
          const updated: SaveProgress = {
            ...prev,
            highestEraIndex: Math.max(prev.highestEraIndex, completedEra + 1, 0),
            completedEras,
            eraStars: nextStars,
            unlockedSkins,
            bestScore: Math.max(prev.bestScore, Math.round(score)),
          };
          saveRef.current = updated;
          setSave(updated);
          persistSaveProgress(updated);
        },
        onRelicFound: (eraId) => {
          const prev = saveRef.current;
          if (prev.foundRelics.includes(eraId)) return;
          const nextRelics = [...prev.foundRelics, eraId];
          const unlockedSkins =
            nextRelics.length >= 10 && !prev.unlockedSkins.includes('leyenda_tricolor')
              ? [...prev.unlockedSkins, 'leyenda_tricolor']
              : prev.unlockedSkins;
          const updated: SaveProgress = {
            ...prev,
            foundRelics: nextRelics,
            unlockedSkins,
          };
          saveRef.current = updated;
          setSave(updated);
          persistSaveProgress(updated);
        },
        onAchievement: (id) => {
          const prev = saveRef.current;
          if (prev.unlockedAchievements.includes(id)) return;
          const spec = ACHIEVEMENTS.find((a) => a.id === id);
          const reward = spec?.reward ?? 50;
          const updated: SaveProgress = {
            ...prev,
            unlockedAchievements: [...prev.unlockedAchievements, id],
            walletPlatica: prev.walletPlatica + reward,
          };
          saveRef.current = updated;
          setSave(updated);
          persistSaveProgress(updated);
        },
        onDailyComplete: () => {
          const today = new Date().toISOString().slice(0, 10);
          commitSave((prev) => ({
            ...prev,
            dailyCompletedDate: today,
            walletPlatica: prev.dailyCompletedDate === today ? prev.walletPlatica + 50 : prev.walletPlatica + 180,
          }));
        },
        onEndlessWave: (wave) => {
          const prev = saveRef.current;
          if (wave <= prev.endlessBestWave) return;
          const updated: SaveProgress = { ...prev, endlessBestWave: wave };
          saveRef.current = updated;
          setSave(updated);
          persistSaveProgress(updated);
        },
        onWalletChange: (deltaPlatica) => {
          const prev = saveRef.current;
          const updated: SaveProgress = {
            ...prev,
            walletPlatica: Math.max(0, prev.walletPlatica + Math.round(deltaPlatica)),
          };
          saveRef.current = updated;
          setSave(updated);
          persistSaveProgress(updated);
        },
        onSceneLoading: setSceneLoading,
        onToggleSummary: () => {
          setSummaryEraId((prev) => (prev ? null : hudEraIdRef.current));
        },
        onArcadeComplete: (mode, won, place) => {
          const prev = saveRef.current;
          const updated: SaveProgress = {
            ...prev,
            ecuavoleyWins: mode === 'ecuavoley' && won ? prev.ecuavoleyWins + 1 : prev.ecuavoleyWins,
            cochesBestPlace:
              mode === 'coches' && typeof place === 'number'
                ? prev.cochesBestPlace === null
                  ? place
                  : Math.min(prev.cochesBestPlace, place)
                : prev.cochesBestPlace,
          };
          saveRef.current = updated;
          setSave(updated);
          persistSaveProgress(updated);
        },
      },
      {
        muted: initial.muted,
        skinId: initial.selectedSkinId,
        difficulty: initial.difficulty,
        upgrades: initial.unlockedUpgrades,
        walletPlatica: initial.walletPlatica,
      },
    );

    engineRef.current = engine;
    engine.setGraphicsQuality(initial.graphicsQuality);
    engine.setFpSensitivity(initial.fpSensitivity);
    engine.setComfort({ shakeStrength: initial.shakeStrength, reduceFlashes: initial.reduceFlashes });
    engine.setPet(initial.selectedPetId);
    engine.setArcadeCustomization(initial.kartColor, initial.kartNumber, initial.ecuavoleyTeamName);
    setHapticsEnabled(initial.hapticsEnabled);
    setVolumes({ music: initial.musicVolume, sfx: initial.sfxVolume });

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const requestedEra = Number.parseInt(params.get('era') ?? '0', 10);
      const safeEra = Number.isFinite(requestedEra)
        ? Math.max(0, Math.min(ERAS.length - 1, requestedEra))
        : 0;
      const showIntro = params.get('intro') === '1';
      document.body.dataset.state = 'playing';
      engine.startNewGame(safeEra, !showIntro);
    }
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      historicalAudio.stopAll();
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  // Initialize native Android shell (landscape lock, immersive fullscreen, hardware back button)
  useEffect(() => {
    let cleanup: (() => void) | undefined;
    void initNativeShell(
      () => {
        // Primero la ventana de arriba (ajustes, resumen, pausa…); si no hay, la pantalla.
        if (closeTopOverlay()) return;
        if (phaseRef.current === 'playing') {
          engineRef.current?.setPaused(true);
        } else if (phaseRef.current === 'paused') {
          engineRef.current?.setPaused(false);
        } else if (phaseRef.current === 'episodes' || phaseRef.current === 'shop') {
          engineRef.current?.returnToTitle();
        } else if (phaseRef.current === 'title') {
          exitNativeApp();
        }
      },
      () => {
        // Stop music/narration & pause game cleanly when app goes to background
        historicalAudio.stopAll();
        if (phaseRef.current === 'playing') {
          engineRef.current?.setPaused(true);
        }
      },
    ).then((fn) => {
      cleanup = fn;
    });
    return () => cleanup?.();
  }, []);

  const handleStart = useCallback((startEra = 0) => {
    setSummaryEraId(null);
    document.body.dataset.state = 'playing';
    // 5.1 Fast 10-second first impression: drop straight into the live 3D plaza with a punchy callout
    engineRef.current?.startNewGame(startEra, true);
  }, []);

  const handleRestart = useCallback(() => {
    setSummaryEraId(null);
    document.body.dataset.state = 'playing';
    const engine = engineRef.current;
    if (engine && typeof engine.restartCurrentMode === 'function') {
      engine.restartCurrentMode();
    } else {
      engine?.startNewGame(eraIndex, false);
    }
  }, [eraIndex]);

  const handleClearInputs = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setVirtualJoystick(0, 0);
    engine.setInteractHeld(false);
    engine.setVehicleInput('gas', false);
    engine.setVehicleInput('brake', false);
    (engine as unknown as { clearInputs?: () => void }).clearInputs?.();
  }, []);

  const handleConsumePhotoRequest = useCallback(() => {
    setPhotoRequest(0);
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.setPaused(false);
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.setPaused(true);
  }, []);

  const handleReturnTitle = useCallback(() => {
    setSummaryEraId(null);
    engineRef.current?.returnToTitle();
  }, []);

  const handleOpenEpisodes = useCallback(() => {
    setSummaryEraId(null);
    engineRef.current?.setMenuScreen('episodes');
  }, []);

  const handleOpenShop = useCallback(() => {
    setSummaryEraId(null);
    engineRef.current?.setMenuScreen('shop');
  }, []);

  const handleSelectDifficulty = useCallback(
    (difficulty: DifficultyId) => {
      commitSave((prev) => ({ ...prev, difficulty }));
    },
    [commitSave],
  );

  const handleSelectOrBuySkin = useCallback(
    (skinId: string) => {
      commitSave((prev) => purchaseSkin(prev, skinId));
      engineRef.current?.playOnomatopoeia('aplauso');
    },
    [commitSave],
  );

  const handleBuyUpgrade = useCallback(
    (upgradeId: ShopUpgradeId) => {
      commitSave((prev) => purchaseUpgrade(prev, upgradeId));
      engineRef.current?.playOnomatopoeia('billete');
    },
    [commitSave],
  );

  const handleToggleMute = useCallback(() => {
    const nextMuted = engineRef.current?.toggleMute() ?? !muted;
    setMuted(nextMuted);
    commitSave((prev) => ({ ...prev, muted: nextMuted }));
  }, [muted, commitSave]);

  const handleDismissDialogue = useCallback(() => {
    engineRef.current?.dismissDialogue();
  }, []);

  const handleSelectChoice = useCallback((choice: PoliticalChoice) => {
    engineRef.current?.selectPoliticalChoice(choice);
  }, []);

  const handleOpenSummary = useCallback((targetEraId?: string) => {
    setSummaryEraId(targetEraId ?? hudEraIdRef.current);
  }, []);

  const handleCloseSummary = useCallback(() => {
    setSummaryEraId(null);
    if (summaryAutoPausedRef.current) {
      summaryAutoPausedRef.current = false;
      if (phaseRef.current === 'paused') engineRef.current?.setPaused(false);
    }
  }, []);

  const handleInteract = useCallback(() => {
    engineRef.current?.triggerInteractOrDenuncia();
  }, []);

  const handleInteractHeld = useCallback((held: boolean) => {
    engineRef.current?.setInteractHeld(held);
  }, []);

  const handleJoystick = useCallback((x: number, y: number) => {
    engineRef.current?.setVirtualJoystick(x, y);
  }, []);

  const handleJump = useCallback(() => {
    engineRef.current?.triggerJump();
  }, []);

  const handleDash = useCallback(() => {
    engineRef.current?.triggerDash();
  }, []);

  const handleTapTiming = useCallback(() => {
    engineRef.current?.tapTimingGame();
  }, []);

  const handleUltimate = useCallback(() => {
    engineRef.current?.triggerUltimate();
  }, []);

  const handleSkipCutscene = useCallback(() => {
    engineRef.current?.skipCutscene();
  }, []);

  const handleStartEndless = useCallback(() => {
    setSummaryEraId(null);
    document.body.dataset.state = 'playing';
    engineRef.current?.startEndlessMode();
  }, []);

  const handleStartFreeRoam = useCallback(() => {
    setSummaryEraId(null);
    document.body.dataset.state = 'playing';
    engineRef.current?.startFreeRoam();
  }, []);

  const handleFastTravel = useCallback((venue: VenueTheme) => {
    engineRef.current?.fastTravel(venue);
  }, []);

  const handleToggleFreeRoamVehicle = useCallback(() => {
    engineRef.current?.toggleFreeRoamVehicle();
  }, []);

  const handleSelectVehicle = useCallback(
    (vehicle: 'foot' | 'bike' | 'kart' | 'taxi' | 'bus' | 'pickup' | 'moto' | 'helicopter' | 'boat') => {
      engineRef.current?.setFreeRoamVehicle(vehicle);
    },
    [],
  );

  const handleBoardVehicle = useCallback(() => {
    engineRef.current?.boardNearbyVehicle();
  }, []);

  const handleGreetPed = useCallback(() => {
    engineRef.current?.greetNearbyPed();
  }, []);

  const handleProvokePed = useCallback(() => {
    engineRef.current?.provokeNearbyPed();
  }, []);

  const handleNextRadio = useCallback(() => {
    engineRef.current?.nextRadioStation();
  }, []);

  const handleSkipRadioSong = useCallback((step: 1 | -1) => {
    engineRef.current?.skipRadioSong(step);
  }, []);

  const handleSelectRadio = useCallback((station: 'exitos_fm' | 'pasillos_fm' | 'fiesta_fm' | 'costa_fm' | 'noticias_fm' | 'off') => {
    engineRef.current?.setRadioStation(station);
  }, []);

  const handleCycleTime = useCallback(() => {
    engineRef.current?.cycleTimeOfDay();
  }, []);

  const handleStartGig = useCallback((kind: 'taxi' | 'delivery' | 'race' | 'bus_route' | 'photo_quest') => {
    engineRef.current?.startStreetGig(kind);
  }, []);

  const handleUseStall = useCallback(() => {
    engineRef.current?.useNearbyStall();
  }, []);

  const handleUseAttraction = useCallback(() => {
    engineRef.current?.triggerNearbyAttraction();
  }, []);

  const handleUseChaos = useCallback(() => {
    engineRef.current?.triggerChaosAction(saveRef.current.playerName);
  }, []);

  const handleUseTransit = useCallback(() => {
    engineRef.current?.triggerTransitAction();
  }, []);

  const handleToggleCinematic = useCallback(() => {
    engineRef.current?.toggleCinematicCam();
  }, []);

  const handleSelectEvent = useCallback((ev: 'none' | 'carnaval' | 'apagon' | 'ano_viejo') => {
    engineRef.current?.setEcuadorEvent(ev);
  }, []);

  const handleSecretCode = useCallback((code: string) => {
    engineRef.current?.applySecretCode(code);
  }, []);

  const handleTuneVehicle = useCallback((patch: { paintHex?: number; neonHex?: number | null; spoiler?: boolean }) => {
    engineRef.current?.tuneCurrentVehicle(patch);
  }, []);

  const handleLaunchFirework = useCallback(() => {
    engineRef.current?.launchTricolorFirework();
  }, []);

  const handleSprayFoam = useCallback(() => {
    engineRef.current?.sprayCarnavalFoam();
  }, []);

  const handlePhotoTaken = useCallback(() => {
    engineRef.current?.notifyPhotoTaken();
  }, []);

  const handleVehicleInput = useCallback((kind: 'gas' | 'brake', held: boolean) => {
    engineRef.current?.setVehicleInput(kind, held);
  }, []);

  const handleSetVehicleGear = useCallback((gear: VehicleGear) => {
    engineRef.current?.setVehicleGear(gear);
  }, []);

  const handleVehicleHorn = useCallback(() => {
    engineRef.current?.triggerVehicleHorn();
  }, []);

  const handleExitVehicle = useCallback(() => {
    engineRef.current?.exitFreeRoamVehicle();
  }, []);

  const handleDismissTutorial = useCallback(() => {
    commitSave((prev) => (prev.tutorialSeen ? prev : { ...prev, tutorialSeen: true }));
  }, [commitSave]);

  const handleStartDaily = useCallback(() => {
    const daySeed = Math.floor(Date.now() / 86400000);
    const eraIdx = daySeed % ERAS.length;
    const mods: Array<'first_person' | 'rain' | 'double_speed'> = ['first_person', 'rain', 'double_speed'];
    const mod = mods[daySeed % mods.length];
    setSummaryEraId(null);
    document.body.dataset.state = 'playing';
    engineRef.current?.startDailyChallenge(eraIdx, mod);
  }, []);

  const handleResetProgress = useCallback(() => {
    // Borra todo, también el pasaporte, y vuelve a pedir «Crea tu pasaporte» de una.
    const fresh = { ...createDefaultSave(), disclaimerAccepted: true };
    commitSave(() => fresh);
    setPassportOpen(false);
    setPassportSetup('create');
  }, [commitSave]);

  const handleToggleCamera = useCallback(() => {
    engineRef.current?.toggleCameraMode();
  }, []);

  const handleRotateCamera = useCallback((dx: number, dy: number) => {
    engineRef.current?.rotateFirstPerson(dx, dy);
  }, []);

  const handlePreviewSkin = useCallback((skinId: string | null) => {
    engineRef.current?.previewSkin(skinId);
  }, []);

  const handleAcceptLegal = useCallback(() => {
    setLegalOpen(false);
    if (!saveRef.current.passportCreated) setPassportSetup('create');
    window.setTimeout(() => {
      commitSave((prev) => ({ ...prev, disclaimerAccepted: true }));
    }, 0);
  }, [commitSave]);

  const handleProtestAction = useCallback((slot: 1 | 2 | 3) => {
    engineRef.current?.triggerProtestAction(slot);
  }, []);

  const handlePlaySfx = useCallback((sfx: OnomatopoeiaSfx) => {
    engineRef.current?.playOnomatopoeia(sfx);
  }, []);

  const handleSelectOrBuyPet = useCallback(
    (petId: PetId) => {
      commitSave((prev) => {
        const next = purchasePet(prev, petId);
        engineRef.current?.setPet(next.selectedPetId);
        return next;
      });
    },
    [commitSave],
  );

  const handlePreviewPet = useCallback((petId: PetId) => {
    engineRef.current?.setPet(petId);
  }, []);

  const handlePreviewUpgrade = useCallback((upgradeId: ShopUpgradeId | null) => {
    engineRef.current?.previewUpgrade(upgradeId);
  }, []);

  const handleStartArcade = useCallback((mode: 'ecuavoley' | 'coches') => {
    setSummaryEraId(null);
    document.body.dataset.state = 'playing';
    engineRef.current?.setArcadeCustomization(
      saveRef.current.kartColor,
      saveRef.current.kartNumber,
      saveRef.current.ecuavoleyTeamName,
    );
    engineRef.current?.startArcadeMode(mode);
    engineRef.current?.setPaused(true);
    setArcadeTutorialMode(mode);
  }, []);

  const handleDismissArcadeTutorial = useCallback(() => {
    setArcadeTutorialMode(null);
    engineRef.current?.setPaused(false);
  }, []);

  const handleEcuavoleyAssist = useCallback(() => {
    engineRef.current?.triggerEcuavoleyAssist();
  }, []);

  const handleEcuavoleyAttack = useCallback((isSpike: boolean) => {
    engineRef.current?.triggerEcuavoleyAttack(isSpike);
  }, []);

  const handleKartAction = useCallback((kind: 'turbo' | 'brake' | 'shove') => {
    engineRef.current?.triggerKartAction(kind);
  }, []);

  const handleSetPostcardPose = useCallback((pose: PostcardPose | null) => {
    engineRef.current?.setPostcardPose(pose);
  }, []);

  const handleQuickEmote = useCallback((emote: QuickEmoteId) => {
    engineRef.current?.triggerQuickEmote(emote);
  }, []);

  const handleClaimDailyStreak = useCallback(() => {
    commitSave((prev) => {
      const status = getDailyStreakStatus(prev);
      if (!status.canClaim) return prev;
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      const nextStreak = prev.lastStreakClaimDate === yesterday ? prev.loginStreak + 1 : 1;
      return {
        ...prev,
        walletPlatica: prev.walletPlatica + status.reward,
        loginStreak: nextStreak,
        lastStreakClaimDate: getTodayIsoDate(),
      };
    });
    engineRef.current?.playOnomatopoeia('billete');
  }, [commitSave]);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#14161f]">
      {/* Isolated WebGL canvas mount */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full" />

      <div className="scene-loader" data-testid="scene-loader" data-loading={sceneLoading} role="status">
        <span className="scene-loader-spinner" />
        <span>Cargando…</span>
      </div>

      {phase === 'title' && (
        <TitleScreen
          save={save}
          onStart={handleStart}
          onStartEndless={handleStartFreeRoam}
          onStartDaily={handleStartDaily}
          onOpenEpisodes={handleOpenEpisodes}
          onOpenShop={handleOpenShop}
          onOpenArcade={() => setArcadeOpen(true)}
          onOpenAlbum={() => setAlbumOpen(true)}
          onOpenPassport={() => setPassportOpen(true)}
          onOpenStreak={() => setStreakOpen(true)}
          onOpenAchievements={() => setAchievementsOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {phase === 'episodes' && (
        <EpisodeAccordionScreen
          save={save}
          onSelectDifficulty={handleSelectDifficulty}
          onStartEra={handleStart}
          onStartFreeRoam={handleStartFreeRoam}
          onOpenSummary={handleOpenSummary}
          onBack={handleReturnTitle}
        />
      )}

      {phase === 'shop' && (
        <ShopWardrobeScreen
          save={save}
          onSelectOrBuySkin={handleSelectOrBuySkin}
          onPreviewSkin={handlePreviewSkin}
          onSelectOrBuyPet={handleSelectOrBuyPet}
          onPreviewPet={handlePreviewPet}
          onBuyUpgrade={handleBuyUpgrade}
          onPreviewUpgrade={handlePreviewUpgrade}
          onBack={handleReturnTitle}
        />
      )}

      {(phase === 'playing' || Boolean(arcadeTutorialMode)) && !dialogue && (
        <GameHud
          hud={hud}
          showMinimap={save.showMinimap}
          showTutorial={!save.tutorialSeen}
          onDismissTutorial={handleDismissTutorial}
          onExitFreeRoam={handleReturnTitle}
          onFastTravel={handleFastTravel}
          onToggleFreeRoamVehicle={handleToggleFreeRoamVehicle}
          onSelectVehicle={handleSelectVehicle}
          onBoardVehicle={handleBoardVehicle}
          onGreetPed={handleGreetPed}
          onProvokePed={handleProvokePed}
          onNextRadio={handleNextRadio}
          onSkipRadioSong={handleSkipRadioSong}
          onSelectRadio={handleSelectRadio}
          onCycleTime={handleCycleTime}
          onStartGig={handleStartGig}
          onUseStall={handleUseStall}
          onUseAttraction={handleUseAttraction}
          onUseChaos={handleUseChaos}
          onUseTransit={handleUseTransit}
          onToggleCinematic={handleToggleCinematic}
          onTogglePhotoPro={() => engineRef.current?.togglePhotoMode()}
          onAdjustPhotoCam={(dy, dp, dd) => engineRef.current?.adjustPhotoCamera(dy, dp, dd)}
          onCapturePhotoPro={(filterCss) => {
            const url = engineRef.current?.capturePhotoDataUrl(filterCss);
            if (!url) return;
            const a = document.createElement('a');
            a.href = url;
            a.download = `cronicas-ecuador-${Date.now()}.png`;
            a.click();
          }}
          onStartStreetRace={(id) => engineRef.current?.startStreetRace(id)}
          onCancelStreetRace={() => engineRef.current?.cancelStreetRace()}
          onStartSoapboxRace={() => engineRef.current?.startSoapboxRace()}
          onCancelSoapboxRace={() => engineRef.current?.cancelSoapboxRace()}
          onPhoneOpenChange={(open) => engineRef.current?.setPhoneOpen(open)}
          onRevealCoders={() => engineRef.current?.triggerCodersReveal()}
          onSelectEvent={handleSelectEvent}
          onSecretCode={handleSecretCode}
          onTuneVehicle={handleTuneVehicle}
          onLaunchFirework={handleLaunchFirework}
          onSprayFoam={handleSprayFoam}
          onToggleCamera={handleToggleCamera}
          onPhotoTaken={handlePhotoTaken}
          onVehicleInput={handleVehicleInput}
          onSetVehicleGear={handleSetVehicleGear}
          onVehicleHorn={handleVehicleHorn}
          onExitVehicle={handleExitVehicle}
          unlockedUpgrades={save.unlockedUpgrades}
          photoRequest={photoRequest}
          onConsumePhotoRequest={handleConsumePhotoRequest}
          onClearInputs={handleClearInputs}
          onPause={handlePause}
          onInteract={handleInteract}
          onInteractHeld={handleInteractHeld}
          onJoystick={handleJoystick}
          onJump={handleJump}
          onDash={handleDash}
          onTapTiming={handleTapTiming}
          onUltimate={handleUltimate}
          onSkipCutscene={handleSkipCutscene}
          onRotateCamera={handleRotateCamera}
          onSetPostcardPose={handleSetPostcardPose}
          onQuickEmote={handleQuickEmote}
          onProtestAction={handleProtestAction}
          onEcuavoleyAssist={handleEcuavoleyAssist}
          onEcuavoleyAttack={handleEcuavoleyAttack}
          onKartAction={handleKartAction}
          arcadeTutorialMode={arcadeTutorialMode}
          onDismissArcadeTutorial={handleDismissArcadeTutorial}
        />
      )}

      {phase === 'playing' && dialogue && (
        <ComicDialogueModal
          dialogue={dialogue}
          onDismiss={handleDismissDialogue}
          onSelectChoice={handleSelectChoice}
          onPlaySfx={handlePlaySfx}
          onOpenSummary={handleOpenSummary}
        />
      )}

      <StatusModal
        phase={arcadeTutorialMode || (summaryEraId && phase === 'paused') ? 'playing' : phase}
        outcome={outcome}
        stats={stats}
        eraIndex={eraIndex}
        bestScore={save.bestScore}
        onResume={handleResume}
        onRestart={handleRestart}
        onOpenEpisodes={handleOpenEpisodes}
        onOpenShop={handleOpenShop}
        onOpenSummary={handleOpenSummary}
        onReturnTitle={handleReturnTitle}
        difficulty={save.difficulty}
        onOpenSettings={() => setSettingsOpen(true)}
        muted={muted}
        cameraMode={hud.cameraMode}
        onOpenHelp={() => setHowToPlayOpen(true)}
        onToggleMute={handleToggleMute}
        onToggleCamera={handleToggleCamera}
        onPhotoMode={() => {
          handleResume();
          setPhotoRequest((n) => n + 1);
        }}
      />

      <HistoricalSummaryDrawer
        eraId={summaryEraId}
        onClose={handleCloseSummary}
      />

      <LegalDisclaimerModal open={legalOpen} onAccept={handleAcceptLegal} />
      <HowToPlayModal
        open={howToPlayOpen}
        onClose={() => {
          setHowToPlayOpen(false);
          if (phase === 'playing') engineRef.current?.setPaused(false);
          handleDismissTutorial();
        }}
      />
      <AchievementsModal open={achievementsOpen} save={save} onClose={() => setAchievementsOpen(false)} />
      <ArcadeModal
        open={arcadeOpen}
        save={save}
        onUpdateSave={(patch) => commitSave((prev) => ({ ...prev, ...patch }))}
        onStartEcuavoley={() => handleStartArcade('ecuavoley')}
        onStartCoches={() => handleStartArcade('coches')}
        onClose={() => setArcadeOpen(false)}
      />
      <StampAlbumModal open={albumOpen} save={save} onClose={() => setAlbumOpen(false)} />
      <PassportModal
        open={passportOpen}
        save={save}
        onEdit={() => setPassportSetup('edit')}
        onClose={() => setPassportOpen(false)}
      />
      <PassportSetupModal
        open={passportSetup !== null}
        mode={passportSetup ?? 'edit'}
        save={save}
        onSave={(patch) => commitSave((prev) => ({ ...prev, ...patch }))}
        onClose={() => setPassportSetup(null)}
      />
      <DailyStreakModal
        open={streakOpen}
        save={save}
        onClaim={handleClaimDailyStreak}
        onClose={() => setStreakOpen(false)}
      />
      <SettingsModal
        open={settingsOpen}
        save={save}
        onUpdate={(patch) => commitSave((prev) => ({ ...prev, ...patch }))}
        onResetProgress={handleResetProgress}
        onOpenHelp={() => {
          setSettingsOpen(false);
          setHowToPlayOpen(true);
        }}
        onOpenLegal={() => {
          setSettingsOpen(false);
          setLegalOpen(true);
        }}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Portrait fallback prompt for mobile web browsers */}
      <div className="rotate-overlay fixed inset-0 z-[100] bg-[#070b15] text-white flex-col items-center justify-center gap-3 p-6 text-center">
        <RotateCw className="w-10 h-10 text-amber-400 animate-spin" style={{ animationDuration: '3s' }} />
        <p className="font-game text-lg font-bold">Gira tu dispositivo</p>
        <p className="text-xs text-slate-300">Se juega en modo horizontal</p>
      </div>
    </main>
  );
}
