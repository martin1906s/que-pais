import { RotateCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ComicDialogueModal } from './components/ComicDialogueModal';
import { EpisodeAccordionScreen } from './components/EpisodeAccordionScreen';
import { GameHud } from './components/GameHud';
import { HistoricalSummaryDrawer } from './components/HistoricalSummaryDrawer';
import { LegalDisclaimerModal } from './components/LegalDisclaimerModal';
import { ShopWardrobeScreen } from './components/ShopWardrobeScreen';
import { StatusModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import { CarondeletEngine } from './game/engine/CarondeletEngine';
import { ERAS } from './game/eras';
import { historicalAudio } from './game/historicalAudio';
import { exitNativeApp, initNativeShell } from './game/native';
import {
  createInitialRunStats,
  loadSaveProgress,
  persistSaveProgress,
} from './game/rules';
import { purchaseSkin, purchaseUpgrade } from './game/skinsAndShop';
import type {
  ActiveDialogue,
  DifficultyId,
  GameOutcome,
  GamePhase,
  HudSnapshot,
  OnomatopoeiaSfx,
  PoliticalChoice,
  RunStats,
  SaveProgress,
  ShopUpgradeId,
} from './game/types';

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
    cameraMode: 'third',
    comboCount: 0,
    comboTimerRatio: 0,
    stealthAlertRatio: 0,
    speedBoostActive: false,
    ultimateRatio: 0,
    relicFound: false,
    isEndless: false,
    nearBall: false,
    soccerScoreText: null,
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
  const phaseRef = useRef<GamePhase>(phase);
  phaseRef.current = phase;

  const saveRef = useRef<SaveProgress>(save);
  saveRef.current = save;
  const hudEraIdRef = useRef<string>(ERAS[0].id);
  hudEraIdRef.current = hud.eraId;
  const summaryEraIdRef = useRef<string | null>(summaryEraId);
  summaryEraIdRef.current = summaryEraId;

  const commitSave = useCallback((updater: (prev: SaveProgress) => SaveProgress) => {
    const updated = updater(saveRef.current);
    saveRef.current = updated;
    setSave(updated);
    persistSaveProgress(updated);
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

  // Mount isolated Three.js engine once
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const initial = saveRef.current;
    const engine = new CarondeletEngine(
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
          const updated: SaveProgress = {
            ...prev,
            highestEraIndex: Math.max(prev.highestEraIndex, completedEra + 1, 0),
            completedEras,
            eraStars: { ...prev.eraStars, [completedEra]: Math.max(prevStars, stars) },
            bestScore: Math.max(prev.bestScore, Math.round(score)),
          };
          saveRef.current = updated;
          setSave(updated);
          persistSaveProgress(updated);
        },
        onRelicFound: (eraId) => {
          const prev = saveRef.current;
          if (prev.foundRelics.includes(eraId)) return;
          const updated: SaveProgress = {
            ...prev,
            foundRelics: [...prev.foundRelics, eraId],
          };
          saveRef.current = updated;
          setSave(updated);
          persistSaveProgress(updated);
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
        onToggleSummary: () => {
          setSummaryEraId((prev) => (prev ? null : hudEraIdRef.current));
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

    return () => {
      historicalAudio.stopAll();
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Initialize native Android shell (landscape lock, immersive fullscreen, hardware back button)
  useEffect(() => {
    let cleanup: (() => void) | undefined;
    void initNativeShell(() => {
      if (summaryEraIdRef.current) {
        setSummaryEraId(null);
      } else if (phaseRef.current === 'playing') {
        engineRef.current?.setPaused(true);
      } else if (phaseRef.current === 'paused') {
        engineRef.current?.setPaused(false);
      } else if (phaseRef.current === 'episodes' || phaseRef.current === 'shop') {
        engineRef.current?.returnToTitle();
      } else if (phaseRef.current === 'title') {
        exitNativeApp();
      }
    }).then((fn) => {
      cleanup = fn;
    });
    return () => cleanup?.();
  }, []);

  const handleStart = useCallback((startEra = 0) => {
    setSummaryEraId(null);
    document.body.dataset.state = 'playing';
    engineRef.current?.startNewGame(startEra, false);
  }, []);

  const handleRestart = useCallback(() => {
    setSummaryEraId(null);
    document.body.dataset.state = 'playing';
    engineRef.current?.startNewGame(eraIndex, false);
  }, [eraIndex]);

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

  const handleToggleCamera = useCallback(() => {
    engineRef.current?.toggleCameraMode();
  }, []);

  const handleRotateCamera = useCallback((dx: number, dy: number) => {
    engineRef.current?.rotateFirstPerson(dx, dy);
  }, []);

  const handlePreviewSkin = useCallback((skinId: string | null) => {
    engineRef.current?.previewSkin(skinId);
  }, []);

  const handleCycleGraphics = useCallback(() => {
    const order: Array<'auto' | 'alta' | 'media'> = ['auto', 'alta', 'media'];
    commitSave((prev) => {
      const next = order[(order.indexOf(prev.graphicsQuality) + 1) % order.length];
      return { ...prev, graphicsQuality: next };
    });
  }, [commitSave]);

  const handleAcceptLegal = useCallback(() => {
    setLegalOpen(false);
    commitSave((prev) => ({ ...prev, disclaimerAccepted: true }));
  }, [commitSave]);

  const handleProtestAction = useCallback((slot: 1 | 2 | 3) => {
    engineRef.current?.triggerProtestAction(slot);
  }, []);

  const handlePlaySfx = useCallback((sfx: OnomatopoeiaSfx) => {
    engineRef.current?.playOnomatopoeia(sfx);
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#14161f]">
      {/* Isolated WebGL canvas mount */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full" />

      {phase === 'title' && (
        <TitleScreen
          save={save}
          onStart={handleStart}
          onStartEndless={handleStartEndless}
          onOpenEpisodes={handleOpenEpisodes}
          onOpenShop={handleOpenShop}
          onSelectDifficulty={handleSelectDifficulty}
          onCycleGraphics={handleCycleGraphics}
          onOpenLegal={() => setLegalOpen(true)}
        />
      )}

      {phase === 'episodes' && (
        <EpisodeAccordionScreen
          save={save}
          onSelectDifficulty={handleSelectDifficulty}
          onStartEra={handleStart}
          onOpenSummary={handleOpenSummary}
          onBack={handleReturnTitle}
        />
      )}

      {phase === 'shop' && (
        <ShopWardrobeScreen
          save={save}
          onSelectOrBuySkin={handleSelectOrBuySkin}
          onPreviewSkin={handlePreviewSkin}
          onBuyUpgrade={handleBuyUpgrade}
          onBack={handleReturnTitle}
        />
      )}

      {phase === 'playing' && !dialogue && (
        <GameHud
          hud={hud}
          unlockedUpgrades={save.unlockedUpgrades}
          muted={muted}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onOpenSummary={() => handleOpenSummary(hud.eraId)}
          onInteract={handleInteract}
          onInteractHeld={handleInteractHeld}
          onJoystick={handleJoystick}
          onJump={handleJump}
          onDash={handleDash}
          onTapTiming={handleTapTiming}
          onUltimate={handleUltimate}
          onSkipCutscene={handleSkipCutscene}
          onToggleCamera={handleToggleCamera}
          onRotateCamera={handleRotateCamera}
          onProtestAction={handleProtestAction}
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
        phase={phase}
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
      />

      <HistoricalSummaryDrawer
        eraId={summaryEraId}
        onClose={handleCloseSummary}
      />

      <LegalDisclaimerModal open={legalOpen} onAccept={handleAcceptLegal} />

      {/* Portrait fallback prompt for mobile web browsers */}
      <div className="rotate-overlay fixed inset-0 z-[100] bg-[#070b15] text-white flex-col items-center justify-center gap-3 p-6 text-center">
        <RotateCw className="w-10 h-10 text-amber-400 animate-spin" style={{ animationDuration: '3s' }} />
        <p className="font-game text-lg font-bold">Gira tu dispositivo</p>
        <p className="text-xs text-slate-300">Se juega en modo horizontal</p>
      </div>
    </main>
  );
}
