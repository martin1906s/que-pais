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
import { closeTopOverlay } from './components/ui';
import { ACHIEVEMENTS } from './game/achievements';
import { CarondeletEngine } from './game/engine/CarondeletEngine';
import { ERAS } from './game/eras';
import { historicalAudio } from './game/historicalAudio';
import { exitNativeApp, initNativeShell, setHapticsEnabled } from './game/native';
import {
  createDefaultSave,
  createInitialRunStats,
  getDailyStreakStatus,
  getTodayIsoDate,
  persistSaveProgress,
} from './game/rules';
import { purchasePet, purchaseSkin, purchaseUpgrade } from './game/skinsAndShop';
import type {
  ActiveDialogue,
  DifficultyId,
  GameOutcome,
  GamePhase,
  HudSnapshot,
  PetId,
  RunStats,
  SaveProgress,
  ShopUpgradeId,
} from './game/types';
import { setVolumes } from './game/volume';
import { useEngineActions } from './hooks/useEngineActions';
import { createInitialHud, useGameProgress } from './hooks/useGameProgress';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CarondeletEngine | null>(null);

  const { save, setSave, saveRef, commitSave } = useGameProgress(engineRef);
  const actions = useEngineActions(engineRef, saveRef);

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
  const [passportSetup, setPassportSetup] = useState<'create' | 'edit' | null>(() =>
    save.disclaimerAccepted && !save.passportCreated ? 'create' : null,
  );
  const [streakOpen, setStreakOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [sceneLoading, setSceneLoading] = useState(true);
  const [photoRequest, setPhotoRequest] = useState(0);

  const phaseRef = useRef<GamePhase>(phase);
  phaseRef.current = phase;
  const hudEraIdRef = useRef<string>(ERAS[0].id);
  hudEraIdRef.current = hud.eraId;
  const summaryShownForRef = useRef<string | null>(null);
  const summaryAutoPausedRef = useRef(false);

  useEffect(() => {
    if (hud.isFreeRoam) {
      setSummaryEraId(null);
      return;
    }
    if (phase !== 'playing') {
      if (phase === 'title' || phase === 'episodes') summaryShownForRef.current = null;
      return;
    }
    if (!engineRef.current?.isStoryRun() || summaryShownForRef.current === hud.eraId) return;
    summaryShownForRef.current = hud.eraId;
    summaryAutoPausedRef.current = true;
    engineRef.current?.setPaused(true);
    setSummaryEraId(hud.eraId);
  }, [phase, hud.eraId, hud.isFreeRoam]);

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
      const applySave = (updater: (prev: SaveProgress) => SaveProgress) => {
        const updated = updater(saveRef.current);
        if (updated === saveRef.current) return;
        saveRef.current = updated;
        setSave(updated);
        persistSaveProgress(updated);
      };

      engine = new CarondeletEngine(
        mountEl,
        {
          onPhaseChange: (nextPhase, nextOutcome, nextStats, nextEra) => {
            document.body.dataset.state = nextPhase;
            setPhase(nextPhase);
            setOutcome(nextOutcome);
            setStats(nextStats);
            setEraIndex(nextEra);
            applySave((prev) =>
              nextStats.score > prev.bestScore ? { ...prev, bestScore: Math.round(nextStats.score) } : prev,
            );
          },
          onHudUpdate: setHud,
          onDialogueChange: setDialogue,
          onProgressUnlock: (completedEra, score, stars = 1) => {
            applySave((prev) => {
              const completedEras = prev.completedEras.includes(completedEra)
                ? prev.completedEras
                : [...prev.completedEras, completedEra];
              const nextStars = { ...prev.eraStars, [completedEra]: Math.max(prev.eraStars[completedEra] ?? 0, stars) };
              const totalStars = Object.values(nextStars).reduce((a, b) => a + b, 0);
              const unlockedSkins =
                (totalStars >= 25 || prev.foundRelics.length >= 10) && !prev.unlockedSkins.includes('leyenda_tricolor')
                  ? [...prev.unlockedSkins, 'leyenda_tricolor']
                  : prev.unlockedSkins;
              return {
                ...prev,
                highestEraIndex: Math.max(prev.highestEraIndex, completedEra + 1, 0),
                completedEras,
                eraStars: nextStars,
                unlockedSkins,
                bestScore: Math.max(prev.bestScore, Math.round(score)),
              };
            });
          },
          onRelicFound: (eraId) => {
            applySave((prev) => {
              if (prev.foundRelics.includes(eraId)) return prev;
              const nextRelics = [...prev.foundRelics, eraId];
              const unlockedSkins =
                nextRelics.length >= 10 && !prev.unlockedSkins.includes('leyenda_tricolor')
                  ? [...prev.unlockedSkins, 'leyenda_tricolor']
                  : prev.unlockedSkins;
              return { ...prev, foundRelics: nextRelics, unlockedSkins };
            });
          },
          onAchievement: (id) => {
            applySave((prev) => {
              if (prev.unlockedAchievements.includes(id)) return prev;
              const reward = ACHIEVEMENTS.find((a) => a.id === id)?.reward ?? 50;
              return {
                ...prev,
                unlockedAchievements: [...prev.unlockedAchievements, id],
                walletPlatica: prev.walletPlatica + reward,
              };
            });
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
            applySave((prev) => (wave <= prev.endlessBestWave ? prev : { ...prev, endlessBestWave: wave }));
          },
          onWalletChange: (deltaPlatica) => {
            applySave((prev) => ({
              ...prev,
              walletPlatica: Math.max(0, prev.walletPlatica + Math.round(deltaPlatica)),
            }));
          },
          onSceneLoading: setSceneLoading,
          onToggleSummary: () => {
            if (!engineRef.current?.isStoryRun()) return;
            setSummaryEraId((prev) => (prev ? null : hudEraIdRef.current));
          },
          onArcadeComplete: (mode, won, place) => {
            applySave((prev) => ({
              ...prev,
              ecuavoleyWins: mode === 'ecuavoley' && won ? prev.ecuavoleyWins + 1 : prev.ecuavoleyWins,
              cochesBestPlace:
                mode === 'coches' && typeof place === 'number'
                  ? prev.cochesBestPlace === null
                    ? place
                    : Math.min(prev.cochesBestPlace, place)
                  : prev.cochesBestPlace,
            }));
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
        document.body.dataset.state = 'playing';
        engine.startNewGame(safeEra, params.get('intro') !== '1');
      }
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      historicalAudio.stopAll();
      engine?.dispose();
      engineRef.current = null;
    };
  }, [commitSave, saveRef, setSave]);

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    void initNativeShell(
      () => {
        if (closeTopOverlay()) return;
        if (phaseRef.current === 'playing') engineRef.current?.setPaused(true);
        else if (phaseRef.current === 'paused') engineRef.current?.setPaused(false);
        else if (phaseRef.current === 'episodes' || phaseRef.current === 'shop') engineRef.current?.returnToTitle();
        else if (phaseRef.current === 'title') exitNativeApp();
      },
      () => {
        historicalAudio.stopAll();
        if (phaseRef.current === 'playing') engineRef.current?.setPaused(true);
      },
    ).then((fn) => {
      cleanup = fn;
    });
    return () => cleanup?.();
  }, []);

  const handleStart = useCallback((startEra = 0) => {
    setSummaryEraId(null);
    document.body.dataset.state = 'playing';
    engineRef.current?.startNewGame(startEra, true);
  }, []);

  const handleStartFreeRoam = useCallback(() => {
    setSummaryEraId(null);
    document.body.dataset.state = 'playing';
    engineRef.current?.startFreeRoam();
  }, []);

  const handleStartDaily = useCallback(() => {
    const daySeed = Math.floor(Date.now() / 86400000);
    const eraIdx = daySeed % ERAS.length;
    const mods: Array<'first_person' | 'rain' | 'double_speed'> = ['first_person', 'rain', 'double_speed'];
    setSummaryEraId(null);
    document.body.dataset.state = 'playing';
    engineRef.current?.startDailyChallenge(eraIdx, mods[daySeed % mods.length]);
  }, []);

  const handleRestart = useCallback(() => {
    setSummaryEraId(null);
    document.body.dataset.state = 'playing';
    const engine = engineRef.current;
    if (engine && typeof engine.restartCurrentMode === 'function') engine.restartCurrentMode();
    else engine?.startNewGame(eraIndex, false);
  }, [eraIndex]);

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

  const handleOpenSummary = useCallback((targetEraId?: string) => {
    if (phaseRef.current !== 'episodes' && !engineRef.current?.isStoryRun()) return;
    setSummaryEraId(targetEraId ?? hudEraIdRef.current);
  }, []);

  const handleCloseSummary = useCallback(() => {
    setSummaryEraId(null);
    if (summaryAutoPausedRef.current) {
      summaryAutoPausedRef.current = false;
      if (phaseRef.current === 'paused') engineRef.current?.setPaused(false);
    }
  }, []);

  const handleSelectDifficulty = useCallback(
    (difficulty: DifficultyId) => commitSave((prev) => ({ ...prev, difficulty })),
    [commitSave],
  );

  const handleSelectOrBuySkin = useCallback(
    (skinId: string) => {
      commitSave((prev) => purchaseSkin(prev, skinId));
      engineRef.current?.playOnomatopoeia('aplauso');
    },
    [commitSave],
  );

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

  const handleDismissTutorial = useCallback(() => {
    commitSave((prev) => (prev.tutorialSeen ? prev : { ...prev, tutorialSeen: true }));
  }, [commitSave]);

  const handleResetProgress = useCallback(() => {
    commitSave(() => ({ ...createDefaultSave(), disclaimerAccepted: true }));
    setPassportOpen(false);
    setPassportSetup('create');
  }, [commitSave]);

  const handleAcceptLegal = useCallback(() => {
    setLegalOpen(false);
    if (!saveRef.current.passportCreated) setPassportSetup('create');
    window.setTimeout(() => commitSave((prev) => ({ ...prev, disclaimerAccepted: true })), 0);
  }, [commitSave, saveRef]);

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
  }, [saveRef]);

  const handleDismissArcadeTutorial = useCallback(() => {
    setArcadeTutorialMode(null);
    engineRef.current?.setPaused(false);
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
          onPreviewSkin={actions.previewSkin}
          onSelectOrBuyPet={handleSelectOrBuyPet}
          onPreviewPet={actions.previewPet}
          onBuyUpgrade={handleBuyUpgrade}
          onPreviewUpgrade={actions.previewUpgrade}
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
          onFastTravel={actions.fastTravel}
          onToggleFreeRoamVehicle={actions.toggleFreeRoamVehicle}
          onSelectVehicle={actions.selectVehicle}
          onBoardVehicle={actions.boardVehicle}
          onGreetPed={actions.greetPed}
          onProvokePed={actions.provokePed}
          onNextRadio={actions.nextRadio}
          onSkipRadioSong={actions.skipRadioSong}
          onSelectRadio={actions.selectRadio}
          onCycleTime={actions.cycleTime}
          onStartGig={actions.startGig}
          onUseStall={actions.useStall}
          onUseAttraction={actions.useAttraction}
          onUseChaos={actions.useChaos}
          onUseTransit={actions.useTransit}
          onToggleCinematic={actions.toggleCinematic}
          onTogglePhotoPro={actions.togglePhotoPro}
          onAdjustPhotoCam={actions.adjustPhotoCam}
          onCapturePhotoPro={actions.capturePhotoPro}
          onStartStreetRace={actions.startStreetRace}
          onCancelStreetRace={actions.cancelStreetRace}
          onStartSoapboxRace={actions.startSoapboxRace}
          onCancelSoapboxRace={actions.cancelSoapboxRace}
          onPhoneOpenChange={actions.setPhoneOpen}
          onRevealCoders={actions.revealCoders}
          onSelectEvent={actions.selectEvent}
          onSecretCode={actions.secretCode}
          onTuneVehicle={actions.tuneVehicle}
          onLaunchFirework={actions.launchFirework}
          onSprayFoam={actions.sprayFoam}
          onToggleCamera={actions.toggleCamera}
          onPhotoTaken={actions.photoTaken}
          onVehicleInput={actions.vehicleInput}
          onSetVehicleGear={actions.setVehicleGear}
          onVehicleHorn={actions.vehicleHorn}
          onExitVehicle={actions.exitVehicle}
          unlockedUpgrades={save.unlockedUpgrades}
          photoRequest={photoRequest}
          onConsumePhotoRequest={() => setPhotoRequest(0)}
          onClearInputs={actions.clearInputs}
          onPause={actions.pause}
          onInteract={actions.interact}
          onInteractHeld={actions.interactHeld}
          onJoystick={actions.joystick}
          onJump={actions.jump}
          onDash={actions.dash}
          onTapTiming={actions.tapTiming}
          onUltimate={actions.ultimate}
          onSkipCutscene={actions.skipCutscene}
          onRotateCamera={actions.rotateCamera}
          onSetPostcardPose={actions.setPostcardPose}
          onQuickEmote={actions.quickEmote}
          onProtestAction={actions.protestAction}
          onEcuavoleyAssist={actions.ecuavoleyAssist}
          onEcuavoleyAttack={actions.ecuavoleyAttack}
          onKartAction={actions.kartAction}
          arcadeTutorialMode={arcadeTutorialMode}
          onDismissArcadeTutorial={handleDismissArcadeTutorial}
        />
      )}

      {phase === 'playing' && dialogue && (
        <ComicDialogueModal
          dialogue={dialogue}
          onDismiss={actions.dismissDialogue}
          onSelectChoice={actions.selectChoice}
          onPlaySfx={actions.playSfx}
          onOpenSummary={handleOpenSummary}
        />
      )}

      <StatusModal
        phase={arcadeTutorialMode || (summaryEraId && phase === 'paused') ? 'playing' : phase}
        isFreeRoam={hud.isFreeRoam}
        outcome={outcome}
        stats={stats}
        eraIndex={eraIndex}
        bestScore={save.bestScore}
        onResume={actions.resume}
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
        onToggleCamera={actions.toggleCamera}
        onPhotoMode={() => {
          actions.resume();
          setPhotoRequest((n) => n + 1);
        }}
      />

      <HistoricalSummaryDrawer
        eraId={hud.isFreeRoam || (phase !== 'episodes' && !engineRef.current?.isStoryRun()) ? null : summaryEraId}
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

      <div className="rotate-overlay fixed inset-0 z-[100] bg-[#070b15] text-white flex-col items-center justify-center gap-3 p-6 text-center">
        <RotateCw className="w-10 h-10 text-amber-400 animate-spin" style={{ animationDuration: '3s' }} />
        <p className="font-game text-lg font-bold">Gira tu dispositivo</p>
        <p className="text-xs text-slate-300">Se juega en modo horizontal</p>
      </div>
    </main>
  );
}
