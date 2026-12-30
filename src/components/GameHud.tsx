import { Clock, Eye, Flag, Pause, Smile, Swords, Target, Zap } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { clipRecorder, type ClipRecorderState } from '../game/clipRecorder';
import type { EcuadorEventKind } from '../game/engine/openWorldAttractions';
import { isTouchDevice } from '../game/native';
import type { RadioStationId } from '../game/radio';
import { computeAdjustedActionCost } from '../game/rules';
import { getPlayerUpgradeModifiers } from '../game/skinsAndShop';
import type {
  HudSnapshot,
  PostcardPose,
  QuickEmoteId,
  ShopUpgradeId,
  VehicleGear,
  VenueTheme,
} from '../game/types';
import { CalloutBanner } from './CalloutBanner';
import { CutsceneOverlay } from './CutsceneOverlay';
import { EmoteWheelModal } from './EmoteWheelModal';
import { GtaPhoneModal, type GtaVehicleChoice, type StreetGigKind } from './GtaPhoneModal';
import { TouchControls } from './TouchControls';
import { VehicleWheelModal } from './VehicleWheelModal';
import { HudFreeRoamChips, HudFreeRoamDock } from './hud/HudFreeRoamDock';
import { ArcadeTutorialOverlay, LoreCardModal, RacePillsOverlay } from './hud/HudOverlays';
import { HudPhotoProBar, HudPostcardMode } from './hud/HudPhotoStudio';
import { HudPromptStack } from './hud/HudPromptStack';
import { HudTopLeft } from './hud/HudTopLeft';
import {
  BRIEFING_LEAVE_MS,
  BRIEFING_SHOW_MS,
  getLiveMissionHint,
  type PhotoFilterId,
} from './hud/hudHelpers';
import { useOverlay } from './ui/overlayStack';

interface GameHudProps {
  hud: HudSnapshot;
  showMinimap: boolean;
  showTutorial: boolean;
  onDismissTutorial: () => void;
  onExitFreeRoam: () => void;
  onFastTravel: (venue: VenueTheme) => void;
  onToggleFreeRoamVehicle?: () => void;
  onSelectVehicle?: (vehicle: GtaVehicleChoice) => void;
  onBoardVehicle?: () => void;
  onGreetPed?: () => void;
  onProvokePed?: () => void;
  onNextRadio?: () => void;
  onSelectRadio?: (station: RadioStationId) => void;
  onCycleTime?: () => void;
  onStartGig?: (kind: StreetGigKind) => void;
  onUseStall?: () => void;
  onUseAttraction?: () => void;
  onUseChaos?: () => void;
  onUseTransit?: () => void;
  onToggleCinematic?: () => void;
  onTogglePhotoPro?: () => void;
  onAdjustPhotoCam?: (dYaw: number, dPitch: number, dDist: number) => void;
  onCapturePhotoPro?: (filterCss: string) => void;
  onStartStreetRace?: (id: 'panecillo' | 'malecon' | 'cotopaxi') => void;
  onCancelStreetRace?: () => void;
  onStartSoapboxRace?: () => void;
  onCancelSoapboxRace?: () => void;
  onPhoneOpenChange?: (open: boolean) => void;
  onRevealCoders?: () => void;
  onSelectEvent?: (event: EcuadorEventKind) => void;
  onSecretCode?: (code: string) => void;
  onTuneVehicle?: (patch: { paintHex?: number; neonHex?: number | null; spoiler?: boolean }) => void;
  onLaunchFirework?: () => void;
  onSprayFoam?: () => void;
  onToggleCamera?: () => void;
  onPhotoTaken?: () => void;
  onVehicleInput: (kind: 'gas' | 'brake', held: boolean) => void;
  onSetVehicleGear?: (gear: VehicleGear) => void;
  onVehicleHorn: () => void;
  onExitVehicle: () => void;
  unlockedUpgrades: ShopUpgradeId[];
  photoRequest: number;
  onConsumePhotoRequest?: () => void;
  onClearInputs?: () => void;
  onPause: () => void;
  onInteract: () => void;
  onInteractHeld: (held: boolean) => void;
  onJoystick: (x: number, y: number) => void;
  onJump: () => void;
  onDash: () => void;
  onTapTiming: () => void;
  onUltimate: () => void;
  onSkipCutscene: () => void;
  onRotateCamera: (dx: number, dy: number) => void;
  onSetPostcardPose?: (pose: PostcardPose | null) => void;
  onQuickEmote?: (emote: QuickEmoteId) => void;
  onProtestAction: (slot: 1 | 2 | 3) => void;
  onEcuavoleyAssist?: () => void;
  onEcuavoleyAttack?: (isSpike: boolean) => void;
  onKartAction?: (kind: 'turbo' | 'brake' | 'shove') => void;
  arcadeTutorialMode?: 'ecuavoley' | 'coches' | null;
  onDismissArcadeTutorial?: () => void;
}

export function GameHud({
  hud,
  showMinimap,
  showTutorial,
  onDismissTutorial,
  onExitFreeRoam,
  onFastTravel,
  onToggleFreeRoamVehicle,
  onSelectVehicle,
  onBoardVehicle,
  onGreetPed,
  onProvokePed,
  onNextRadio,
  onSelectRadio,
  onCycleTime,
  onStartGig,
  onUseStall,
  onUseAttraction,
  onUseChaos,
  onUseTransit,
  onTogglePhotoPro,
  onAdjustPhotoCam,
  onCapturePhotoPro,
  onStartStreetRace,
  onCancelStreetRace,
  onStartSoapboxRace,
  onCancelSoapboxRace,
  onPhoneOpenChange,
  onRevealCoders,
  onSelectEvent,
  onSecretCode,
  onTuneVehicle,
  onLaunchFirework,
  onSprayFoam,
  onToggleCamera,
  onPhotoTaken,
  onVehicleInput,
  onSetVehicleGear,
  onVehicleHorn,
  onExitVehicle,
  unlockedUpgrades,
  photoRequest,
  onConsumePhotoRequest,
  onClearInputs,
  onPause,
  onInteract,
  onInteractHeld,
  onJoystick,
  onJump,
  onDash,
  onTapTiming,
  onUltimate,
  onSkipCutscene,
  onRotateCamera,
  onSetPostcardPose,
  onQuickEmote,
  onProtestAction,
  onEcuavoleyAssist,
  onEcuavoleyAttack,
  onKartAction,
  arcadeTutorialMode,
  onDismissArcadeTutorial,
}: GameHudProps) {
  const showTouch = useMemo(() => isTouchDevice(), []);
  const lookPointerRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const [photoMode, setPhotoMode] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [emoteWheelOpen, setEmoteWheelOpen] = useState(false);
  const [vehicleWheelOpen, setVehicleWheelOpen] = useState(false);
  const [activeLoreCard, setActiveLoreCard] = useState<{ title: string; subtitle: string; fact: string } | null>(null);
  const [photoFilter, setPhotoFilter] = useState<PhotoFilterId>('none');
  const [clipState, setClipState] = useState<ClipRecorderState>(() => clipRecorder.getState());
  const [introToastEra, setIntroToastEra] = useState<number | null>(null);
  const [briefingLeaving, setBriefingLeaving] = useState(false);
  const leaveTimer = useRef<number | null>(null);

  const photoModeRef = useRef<HTMLDivElement | null>(null);
  const photoProRef = useRef<HTMLDivElement | null>(null);
  const phoneWrapRef = useRef<HTMLDivElement | null>(null);
  const vehicleWheelWrapRef = useRef<HTMLDivElement | null>(null);
  const emoteWheelWrapRef = useRef<HTMLDivElement | null>(null);
  const loreCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    onPhoneOpenChange?.(phoneOpen);
  }, [phoneOpen, onPhoneOpenChange]);

  useEffect(() => clipRecorder.subscribe(setClipState), []);

  const closePhotoMode = useCallback(() => {
    setPhotoMode(false);
    onSetPostcardPose?.(null);
  }, [onSetPostcardPose]);

  const closeAllHudModals = useCallback(() => {
    setPhoneOpen(false);
    setVehicleWheelOpen(false);
    setEmoteWheelOpen(false);
    setActiveLoreCard(null);
    setPhotoMode((wasOpen) => {
      if (wasOpen) onSetPostcardPose?.(null);
      return false;
    });
  }, [onSetPostcardPose]);

  const openModalExclusive = useCallback(
    (openFn: () => void) => {
      closeAllHudModals();
      onClearInputs?.();
      openFn();
    },
    [closeAllHudModals, onClearInputs],
  );

  const openLoreCard = useCallback(
    (card: { title: string; subtitle: string; fact: string } | null) => {
      if (!card) {
        setActiveLoreCard(null);
        return;
      }
      openModalExclusive(() => setActiveLoreCard(card));
    },
    [openModalExclusive],
  );

  useOverlay(photoMode, closePhotoMode, photoModeRef);
  useOverlay(Boolean(hud.photoMode), () => onTogglePhotoPro?.(), photoProRef);
  useOverlay(phoneOpen, () => setPhoneOpen(false), phoneWrapRef);
  useOverlay(vehicleWheelOpen, () => setVehicleWheelOpen(false), vehicleWheelWrapRef);
  useOverlay(emoteWheelOpen, () => setEmoteWheelOpen(false), emoteWheelWrapRef);
  useOverlay(Boolean(activeLoreCard), () => setActiveLoreCard(null), loreCardRef);

  const vehicle = hud.isFreeRoam && hud.freeRoamVehicle !== 'foot' ? hud.freeRoamVehicle : undefined;
  const inTransit = Boolean(hud.ridingMetro || hud.ridingTrole);
  const canEmote = !vehicle && !inTransit && !hud.soapboxRace;

  useEffect(() => {
    if (!canEmote && emoteWheelOpen) setEmoteWheelOpen(false);
  }, [canEmote, emoteWheelOpen]);

  useEffect(() => {
    if (inTransit && vehicleWheelOpen) setVehicleWheelOpen(false);
  }, [inTransit, vehicleWheelOpen]);

  useEffect(() => {
    if (hud.photoMode) {
      closeAllHudModals();
      onClearInputs?.();
    }
  }, [hud.photoMode, closeAllHudModals, onClearInputs]);

  const dismissBriefing = () => {
    if (leaveTimer.current !== null) return;
    setBriefingLeaving(true);
    leaveTimer.current = window.setTimeout(() => {
      leaveTimer.current = null;
      setBriefingLeaving(false);
      setIntroToastEra(null);
    }, BRIEFING_LEAVE_MS);
  };

  useEffect(() => () => {
    if (leaveTimer.current !== null) window.clearTimeout(leaveTimer.current);
  }, []);

  useEffect(() => {
    if (photoRequest > 0) {
      openModalExclusive(() => setPhotoMode(true));
      onConsumePhotoRequest?.();
    }
  }, [photoRequest, openModalExclusive, onConsumePhotoRequest]);

  useEffect(() => {
    if (hud.cutscene || hud.isFreeRoam) return;
    setIntroToastEra(hud.eraIndex);
    setBriefingLeaving(false);
    const t = window.setTimeout(dismissBriefing, BRIEFING_SHOW_MS);
    return () => window.clearTimeout(t);
  }, [hud.eraIndex, hud.isFreeRoam, Boolean(hud.cutscene)]);

  const liveHint = useMemo(() => getLiveMissionHint(hud), [hud]);

  if (photoMode) {
    return (
      <HudPostcardMode
        hud={hud}
        containerRef={photoModeRef}
        onSetPostcardPose={onSetPostcardPose}
        onCapturePhotoPro={onCapturePhotoPro}
        onPhotoTaken={onPhotoTaken}
        onClose={closePhotoMode}
      />
    );
  }

  if (hud.cutscene) {
    return (
      <CutsceneOverlay
        key={`${hud.cutscene.kind}-${hud.cutscene.caption}`}
        cutscene={hud.cutscene}
        onSkip={onSkipCutscene}
      />
    );
  }

  const mods = getPlayerUpgradeModifiers(unlockedUpgrades);
  const marchCost = computeAdjustedActionCost(Math.round(50 * mods.protestCostMult), hud.protestCostModifier);
  const megaCost = computeAdjustedActionCost(Math.round(65 * mods.protestCostMult), hud.protestCostModifier);
  const healCost = 40;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between safe-hud">
      {hud.cinematicCam && (
        <>
          <div className="fixed top-0 inset-x-0 h-6 bg-black/85 pointer-events-none z-0" />
          <div className="fixed bottom-0 inset-x-0 h-6 bg-black/85 pointer-events-none z-0" />
        </>
      )}

      {(hud.hp <= 2 || hud.blackoutDark || hud.stealthAlertRatio > 0.35) && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-150"
          style={{
            boxShadow:
              hud.hp <= 2 || hud.stealthAlertRatio > 0.7
                ? 'inset 0 0 85px rgba(220, 38, 38, 0.5)'
                : hud.stealthAlertRatio > 0.35
                  ? 'inset 0 0 75px rgba(250, 204, 21, 0.32)'
                  : 'inset 0 0 100px rgba(8, 12, 24, 0.68)',
          }}
        />
      )}

      {(hud.cameraMode === 'first' || hud.cameraMode === 'free') && (
        <div
          className="fixed inset-y-0 right-0 left-[32%] z-0 pointer-events-auto touch-none"
          onPointerDown={(e) => {
            if (lookPointerRef.current) return;
            lookPointerRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (lookPointerRef.current?.id !== e.pointerId) return;
            const dx = e.clientX - lookPointerRef.current.x;
            const dy = e.clientY - lookPointerRef.current.y;
            lookPointerRef.current.x = e.clientX;
            lookPointerRef.current.y = e.clientY;
            onRotateCamera(dx, dy);
          }}
          onPointerUp={(e) => {
            if (lookPointerRef.current?.id === e.pointerId) lookPointerRef.current = null;
          }}
          onPointerCancel={() => {
            lookPointerRef.current = null;
          }}
          onLostPointerCapture={(e) => {
            if (lookPointerRef.current?.id === e.pointerId) lookPointerRef.current = null;
          }}
        />
      )}

      <div className="relative z-10 flex items-start justify-between gap-2">
        <HudTopLeft hud={hud} showMinimap={showMinimap} onFastTravel={onFastTravel} />

        <div className="flex flex-col items-center gap-1.5 flex-1 min-w-0">
          {!hud.isFreeRoam && introToastEra === hud.eraIndex && hud.missionSummary ? (
            <button
              type="button"
              onClick={dismissBriefing}
              className={`hud-briefing pointer-events-auto ${briefingLeaving ? 'is-leaving' : ''}`}
              aria-label={`Misión: ${hud.missionSummary}. Toca para empezar`}
            >
              <span className="hud-briefing-head">
                <span className="hud-objective-icon" aria-hidden="true">
                  <Target className="w-3.5 h-3.5" />
                </span>
                <span className="hud-briefing-title">{hud.eraTitle}</span>
                {hud.missionModeLabel && <span className="hud-briefing-mode">{hud.missionModeLabel}</span>}
              </span>
              <span className="hud-briefing-text">{hud.missionSummary}</span>
              <span className="hud-briefing-hint" aria-hidden="true">Toca para empezar ▸</span>
            </button>
          ) : !hud.isFreeRoam ? (
            <div className="hud-objective max-w-full">
              <span className="hud-objective-icon" aria-hidden="true">
                <Target className="w-3.5 h-3.5" />
              </span>
              <span className="line-clamp-2">{liveHint}</span>
            </div>
          ) : null}

          {hud.isFreeRoam && !hud.photoMode && (
            <HudFreeRoamDock
              hud={hud}
              vehicle={vehicle}
              inTransit={inTransit}
              onCycleTime={onCycleTime}
              onTogglePhotoPro={onTogglePhotoPro}
              onOpenVehicleWheel={() => openModalExclusive(() => setVehicleWheelOpen(true))}
              onSelectVehicleEnabled={Boolean(onSelectVehicle)}
              onToggleCamera={onToggleCamera}
              onToggleFreeRoamVehicle={onToggleFreeRoamVehicle}
              onOpenPhone={() => openModalExclusive(() => setPhoneOpen(true))}
              onExitFreeRoam={onExitFreeRoam}
              onNextRadio={onNextRadio}
            />
          )}

          <div className="flex items-center gap-1.5 flex-wrap justify-center">
            {hud.isFreeRoam && <HudFreeRoamChips hud={hud} vehicle={vehicle} clipState={clipState} />}
            {hud.raceProgress !== null && (
              <div className="floating-glass px-3 py-1 rounded-full flex items-center gap-2">
                <span className="text-[12px] font-black text-amber-300 tracking-wide whitespace-nowrap">
                  {hud.raceLabel ?? 'META'}
                </span>
                <div className="w-20 sm:w-32 h-2 bg-slate-900 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 origin-left"
                    style={{ transform: `scaleX(${Math.max(0.03, hud.raceProgress)})` }}
                  />
                </div>
                <span className="font-mono-num text-[12px] font-bold text-white">
                  {Math.round(hud.raceProgress * 100)}%
                </span>
              </div>
            )}
            {hud.soccerScoreText && (
              <div className="floating-glass px-4 py-1 rounded-full font-mono-num text-sm sm:text-base font-black text-amber-300 border-amber-400/70">
                {hud.soccerScoreText}
              </div>
            )}
            {hud.missionTimerSec !== null && (
              <div
                className={`hud-timer font-mono-num ${hud.missionTimerSec <= 8 ? 'is-urgent' : ''}`}
                role="timer"
                aria-label={`Quedan ${hud.missionTimerSec} segundos`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{hud.missionTimerSec}s</span>
              </div>
            )}
            {hud.waveInfo && (
              <div className="floating-glass px-3 py-0.5 rounded-full flex items-center gap-1.5 text-xs font-bold text-rose-300">
                <Swords className="w-3.5 h-3.5" />
                <span className="font-mono-num">
                  Oleada {hud.waveInfo.current}/{hud.waveInfo.total} · {hud.waveInfo.defeated}/{hud.waveInfo.needed}
                </span>
              </div>
            )}
            {hud.speedBoostActive && (
              <div className="floating-glass px-2.5 py-0.5 rounded-full flex items-center gap-1 text-[12px] font-black text-cyan-300 border-cyan-400/60">
                <Zap className="w-3 h-3 fill-current" />
                <span>TURBO</span>
              </div>
            )}
          </div>

          {hud.activeEventBanner && (
            <div
              key={hud.activeEventBanner.id}
              className="floating-glass px-3.5 py-1 rounded-full text-[12px] font-extrabold tracking-wide shadow-lg"
              style={{ color: hud.activeEventBanner.color, borderColor: `${hud.activeEventBanner.color}88` }}
            >
              ★ {hud.activeEventBanner.title}
            </div>
          )}
          {hud.comboCount >= 2 && !hud.isMemorial && (
            <div className="floating-glass px-3 py-0.5 rounded-full flex items-center gap-2">
              <span className="font-comic text-base sm:text-lg text-amber-300 leading-none">
                x{hud.comboCount} COMBO
              </span>
              <div className="w-12 h-1 bg-white/15 rounded-full overflow-hidden">
                <div className="h-full bg-amber-400 origin-left" style={{ transform: `scaleX(${hud.comboTimerRatio})` }} />
              </div>
            </div>
          )}
          {hud.stealthAlertRatio > 0.03 && (
            <div className="floating-glass px-3 py-1 rounded-full flex items-center gap-2">
              <Eye className={`w-3.5 h-3.5 ${hud.stealthAlertRatio > 0.7 ? 'text-red-400' : 'text-amber-300'}`} />
              <div className="w-24 sm:w-32 h-1.5 bg-slate-900 rounded-full overflow-hidden">
                <div
                  className={`h-full origin-left ${hud.stealthAlertRatio > 0.7 ? 'bg-red-500' : 'bg-amber-400'}`}
                  style={{ transform: `scaleX(${hud.stealthAlertRatio})` }}
                />
              </div>
            </div>
          )}
          {hud.zoneActive && hud.zoneLabel && (
            <div className="floating-glass px-3.5 py-1.5 rounded-full flex items-center gap-2.5">
              <span className="text-[12px] font-bold text-amber-300 whitespace-nowrap">
                {Math.round(hud.zoneProgress * 100)}%
              </span>
              <div className="w-28 sm:w-44 h-2 bg-slate-900 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 origin-left"
                  style={{ transform: `scaleX(${Math.max(0.02, hud.zoneProgress)})` }}
                />
              </div>
            </div>
          )}
          {hud.channelProgress > 0 && (
            <div className="floating-glass px-3.5 py-1.5 rounded-full flex items-center gap-2">
              <div className="w-28 sm:w-40 h-2 bg-slate-900 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-400 origin-left"
                  style={{ transform: `scaleX(${Math.max(0.02, hud.channelProgress)})` }}
                />
              </div>
              <span className="text-[12px] font-mono-num font-bold text-emerald-300">
                {Math.round(hud.channelProgress * 100)}%
              </span>
            </div>
          )}
          {hud.timingGame?.active && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onTapTiming();
              }}
              className="pointer-events-auto floating-glass px-4 py-2.5 rounded-2xl border-amber-400/60 flex flex-col items-center gap-1.5 shadow-2xl mt-2"
            >
              <div className="flex items-center justify-between w-52 sm:w-64 text-[12px] font-bold">
                <span className="text-amber-300 truncate">{hud.timingGame.label}</span>
                <span className="font-mono-num text-emerald-300">
                  {hud.timingGame.hits}/{hud.timingGame.needed}
                </span>
              </div>
              <div className="relative w-52 sm:w-64 h-4 bg-slate-950/90 rounded-full overflow-hidden border border-white/20">
                <div
                  className="absolute inset-y-0 bg-emerald-400/80"
                  style={{
                    left: `${hud.timingGame.zoneStart * 100}%`,
                    width: `${(hud.timingGame.zoneEnd - hud.timingGame.zoneStart) * 100}%`,
                  }}
                />
                <div
                  className="absolute top-0 bottom-0 w-1.5 bg-white shadow-[0_0_8px_#fff] rounded-full -translate-x-1/2"
                  style={{ left: `${hud.timingGame.cursor * 100}%` }}
                />
              </div>
              <span className="text-[12px] font-bold uppercase tracking-widest text-white/85">
                Toca en la zona verde
              </span>
            </button>
          )}
          {hud.activeCallout && (
            <CalloutBanner
              key={hud.activeCallout.id}
              text={hud.activeCallout.text}
              color={hud.activeCallout.color}
              sfxLabel={hud.activeCallout.sfxLabel}
            />
          )}
        </div>

        {!hud.photoMode && (
          <div className="flex items-start gap-2 shrink-0">
            {!hud.isFreeRoam && (
              <div className="hud-chapter" aria-label={`Año ${hud.yearLabel}. Objetivos ${hud.objectivesCollected} de ${hud.objectivesTotal}`}>
                <span className="hud-chapter-year font-mono-num">{hud.yearLabel}</span>
                <span className="hud-chapter-goals font-mono-num" data-testid="hud-objectives">
                  <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                  {hud.objectivesCollected}/{hud.objectivesTotal}
                </span>
              </div>
            )}
            {canEmote && (
              <button
                type="button"
                onClick={() => (emoteWheelOpen ? setEmoteWheelOpen(false) : openModalExclusive(() => setEmoteWheelOpen(true)))}
                className="hud-pause hud-emote pointer-events-auto"
                aria-label="Gesto rápido: saludo, baile o bandera"
              >
                <Smile className="w-5 h-5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onPause}
              className="hud-pause pointer-events-auto"
              aria-label="Pausa"
            >
              <Pause className="w-5 h-5 fill-current" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {!hud.photoMode && (
        <HudPromptStack
          hud={hud}
          showTouch={showTouch}
          vehicle={vehicle}
          marchCost={marchCost}
          megaCost={megaCost}
          healCost={healCost}
          activeLoreCardOpen={Boolean(activeLoreCard)}
          onBoardVehicle={onBoardVehicle}
          onUseStall={onUseStall}
          onUseAttraction={onUseAttraction}
          onUseChaos={onUseChaos}
          onUseTransit={onUseTransit}
          onRevealCoders={onRevealCoders}
          onStartSoapboxRace={onStartSoapboxRace}
          onOpenLoreCard={openLoreCard}
          onInteract={onInteract}
          onGreetPed={onGreetPed}
          onProvokePed={onProvokePed}
          onVehicleInput={onVehicleInput}
          onSetVehicleGear={onSetVehicleGear}
          onVehicleHorn={onVehicleHorn}
          onNextRadio={onNextRadio}
          onExitVehicle={onExitVehicle}
          onProtestAction={onProtestAction}
        />
      )}

      {arcadeTutorialMode && (
        <ArcadeTutorialOverlay mode={arcadeTutorialMode} onDismiss={onDismissArcadeTutorial} />
      )}

      {showTouch && !hud.photoMode && (
        <TouchControls
          hud={hud}
          showTutorial={showTutorial}
          onDismissTutorial={onDismissTutorial}
          marchCost={marchCost}
          megaCost={megaCost}
          healCost={healCost}
          onJoystick={onJoystick}
          onJump={onJump}
          onDash={onDash}
          onInteractHeld={onInteractHeld}
          onUltimate={onUltimate}
          onProtestAction={onProtestAction}
          onEcuavoleyAssist={onEcuavoleyAssist}
          onEcuavoleyAttack={onEcuavoleyAttack}
          onKartAction={onKartAction}
          onVehicleInput={onVehicleInput}
          onSetVehicleGear={onSetVehicleGear}
          onVehicleHorn={onVehicleHorn}
          onNextRadio={onNextRadio}
          onExitVehicle={onExitVehicle}
        />
      )}

      {!hud.photoMode && (
        <RacePillsOverlay
          hud={hud}
          onCancelSoapboxRace={onCancelSoapboxRace}
          onCancelStreetRace={onCancelStreetRace}
        />
      )}

      {hud.photoMode && (
        <HudPhotoProBar
          containerRef={photoProRef}
          photoFilter={photoFilter}
          onSelectFilter={setPhotoFilter}
          onAdjustPhotoCam={onAdjustPhotoCam}
          onCapturePhotoPro={onCapturePhotoPro}
          onPhotoTaken={onPhotoTaken}
          onTogglePhotoPro={onTogglePhotoPro}
        />
      )}

      {hud.isFreeRoam && (
        <div ref={phoneWrapRef} className="contents">
          <GtaPhoneModal
            open={phoneOpen}
            hud={hud}
            onClose={() => setPhoneOpen(false)}
            onFastTravel={onFastTravel}
            onSelectVehicle={(v) => onSelectVehicle?.(v)}
            onSelectRadio={(st) => onSelectRadio?.(st)}
            onStartGig={(k) => onStartGig?.(k)}
            onStartStreetRace={(id) => onStartStreetRace?.(id)}
            onStartSoapboxRace={() => onStartSoapboxRace?.()}
            onSelectEvent={(ev) => onSelectEvent?.(ev)}
            onSecretCode={(code) => onSecretCode?.(code)}
            onTuneVehicle={(patch) => onTuneVehicle?.(patch)}
            onLaunchFirework={() => onLaunchFirework?.()}
            onSprayFoam={() => onSprayFoam?.()}
            onCycleTime={() => onCycleTime?.()}
            onOpenPhoto={() => {
              openModalExclusive(() => setPhotoMode(true));
              onPhotoTaken?.();
            }}
          />
        </div>
      )}

      {hud.codersRevealing && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-30 pointer-events-none floating-glass px-5 py-2.5 rounded-2xl border-fuchsia-400/70 bg-slate-950/90 text-center shadow-2xl">
          <div className="text-[10px] font-bold uppercase tracking-widest text-fuchsia-300">
            Los 3 programadores giran sus laptops
          </div>
          <div className="text-lg font-black tracking-wider text-amber-300 mt-0.5">
            PRÓXIMAMENTE...
          </div>
        </div>
      )}

      {activeLoreCard && (
        <LoreCardModal
          card={activeLoreCard}
          containerRef={loreCardRef}
          onClose={() => setActiveLoreCard(null)}
        />
      )}

      <div ref={emoteWheelWrapRef} className="contents">
        <EmoteWheelModal
          open={emoteWheelOpen}
          onSelect={(em) => onQuickEmote?.(em)}
          onClose={() => setEmoteWheelOpen(false)}
        />
      </div>

      {hud.isFreeRoam && onSelectVehicle && (
        <div ref={vehicleWheelWrapRef} className="contents">
          <VehicleWheelModal
            open={vehicleWheelOpen}
            current={hud.freeRoamVehicle ?? 'foot'}
            onSelect={(v) => onSelectVehicle(v)}
            onClose={() => setVehicleWheelOpen(false)}
          />
        </div>
      )}
    </div>
  );
}
