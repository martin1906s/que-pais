import {
  Angry,
  Bike,
  BookOpen,
  Bus,
  Camera,
  Car,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Download,
  Eye,
  Film,
  Flag,
  Flame,
  Gauge,
  Hand,
  MapPin,
  Pause,
  Plane,
  Shield,
  Ship,
  Smartphone,
  Smile,
  Square,
  Star,
  Swords,
  Target,
  Trophy,
  Truck,
  Users,
  Video,
  Wrench,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { clipRecorder, type ClipRecorderState } from '../game/clipRecorder';
import { isTouchDevice } from '../game/native';
import type { RadioStationId } from '../game/radio';
import { computeAdjustedActionCost } from '../game/rules';
import { getPlayerUpgradeModifiers } from '../game/skinsAndShop';
import type { HudSnapshot, PostcardPose, QuickEmoteId, ShopUpgradeId, VehicleGear, VenueTheme } from '../game/types';
import { CalloutBanner } from './CalloutBanner';
import { CutsceneOverlay } from './CutsceneOverlay';
import { NowPlayingCard } from './NowPlayingCard';
import { EmoteWheelModal } from './EmoteWheelModal';
import { VehicleWheelModal } from './VehicleWheelModal';
import { GtaPhoneModal, type GtaVehicleChoice, type StreetGigKind } from './GtaPhoneModal';
import type { EcuadorEventKind } from '../game/engine/openWorldAttractions';
import { TouchControls } from './TouchControls';
import { VehicleControls } from './VehicleControls';
import { WorldMap } from './WorldMap';
import { useLongPress } from './ui/useLongPress';
import { Button, HudChip, Modal } from './ui';
import { useOverlay } from './ui/overlayStack';

/** Señal de PARE (octágono rojo) para los botones de salir de las barras. */
function StopSign() {
  return (
    <svg viewBox="0 0 32 32" className="hud-stop" aria-hidden="true">
      <polygon points="10.2,1.5 21.8,1.5 30.5,10.2 30.5,21.8 21.8,30.5 10.2,30.5 1.5,21.8 1.5,10.2" fill="var(--ec-red)" stroke="#111" strokeWidth="2.5" strokeLinejoin="round" />
      <polygon points="11.2,4.5 20.8,4.5 27.5,11.2 27.5,20.8 20.8,27.5 11.2,27.5 4.5,20.8 4.5,11.2" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M11.5 11.5l9 9M20.5 11.5l-9 9" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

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
  onSkipRadioSong?: (step: 1 | -1) => void;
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
  /** Sube cada vez que el menú de pausa pide el modo foto. */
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

/** Cuánto se ve la tarjeta de misión y cuánto tarda en encogerse. */
const BRIEFING_SHOW_MS = 4200;
const BRIEFING_LEAVE_MS = 280;

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`hud-heart ${filled ? 'is-full' : ''}`} aria-hidden="true">
      <path
        d="M12 21 4.2 13.8C2.1 11.7 2.1 8.2 4.3 6.1c2-2 5.3-1.8 7.2.4l.5.6.5-.6c1.9-2.2 5.2-2.4 7.2-.4 2.2 2.1 2.2 5.6.1 7.7L12 21z"
        fill={filled ? 'var(--ec-red)' : 'rgba(255,255,255,0.14)'}
        stroke={filled ? '#111' : 'rgba(255,255,255,0.55)'}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function getLiveMissionHint(hud: HudSnapshot): string {
  if (hud.isFreeRoam) return 'Turismo Libre · Explora el lugar o toma fotos';
  if (hud.isEndless) return 'Sobrevive oleadas · Usa VOZ, PIQUE y tu ULTI';

  const done = hud.objectivesTotal > 0 && hud.objectivesCollected >= hud.objectivesTotal;
  const count = hud.objectivesTotal > 0 ? ` (${hud.objectivesCollected}/${hud.objectivesTotal})` : '';

  switch (hud.missionMode) {
    case 'partido_gol_2001':
      if (hud.soccerScoreText?.includes('1 - 1')) return '¡GOL HISTÓRICO! Disfruta la celebración';
      return hud.nearBall
        ? '¡Balón pegado! Apunta al arco y toca PATEAR'
        : 'Corre hacia el balón y llévalo al arco rival';
    case 'marcha_olimpica':
      return 'Cruza los arcos en orden · Esquiva conos · Toca RITMO';
    case 'ciclismo_cumbre':
      return 'Sigue los arcos · Esquiva charcos · Usa turbos rosa';
    case 'defender_zona':
      return hud.zoneProgress >= 1
        ? '¡Zona asegurada! Habla con el líder (diamante dorado)'
        : `Quédate dentro del círculo y repele guardias (${Math.round(hud.zoneProgress * 100)}%)`;
    case 'escolta_pueblo':
      return done
        ? '¡Marcha completada! Habla con el líder'
        : `Acércate a los ciudadanos y toca USAR${count}`;
    case 'sabotaje_corrupcion':
      return done
        ? '¡Misión lista! Habla con el líder'
        : `Desmantela los puntos corruptos con VOZ / USAR${count}`;
    case 'sigilo_archivo':
      return done
        ? '¡Archivos listos! Habla con el líder'
        : `Evita los conos rojos · Recoge archivos${count}`;
    case 'tertulia_vasija_1950': {
      if (done) return '¡Estreno en la madrugada! Habla con Oswaldo Guayasamín';
      const stepLabels = [
        '1/6 · Acércate al caballete «El Origen» y toca USAR',
        '2/6 · Ve a la biblioteca (Jorge Carrera Andrade) y escribe la Estrofa I',
        '3/6 · Mesa bohemia (Hugo Alemán) · Inspira la Estrofa II',
        '4/6 · Rincón del barro (Jaime Valencia) · Inspira la Estrofa III',
        '5/6 · Ventanal a la Basílica (Jorge E. Adoum) · Inspira la Estrofa IV',
        '6/6 · Frente a la Vasija · Marca el ritmo del Danzante con guitarra',
      ];
      return stepLabels[Math.min(hud.objectivesCollected, stepLabels.length - 1)];
    }
    case 'diablada_ritmo':
      return done
        ? '¡Comparsas encendidas! Habla con el Maestro Caretero'
        : `Esquiva a los diablos y marca el ritmo en los altares${count}`;
    case 'ecuavoley_arcade':
      return hud.arcadeScoreText
        ? `${hud.arcadeScoreText} · Ve al aro y toca USAR o SALTAR`
        : 'Muévete al aro de caída y toca USAR para colocar la bola';
    case 'coches_madera':
      return 'Pisa las rampas doradas de turbo y llega en el podio (Top 3)';
    case 'transmision_ritmo':
      return done
        ? '¡Reto superado! Habla con el líder'
        : `Ve a cada punto y toca justo en la zona verde${count}`;
    case 'escape_ciudad':
      return 'Pisa los turbos y llega al portal antes de que acabe el tiempo';
    case 'oleada_resistencia':
    case 'infinito_plaza':
      return hud.waveInfo
        ? `Aturde enemigos con VOZ · Salta la onda roja (Oleada ${hud.waveInfo.current}/${hud.waveInfo.total})`
        : 'Aturde a los enemigos con VOZ y salta la onda roja';
    case 'relevo_mensajero':
      return done
        ? '¡Relevo completo! Habla con el líder'
        : `Atraviesa los aros luminosos siguiendo la flecha${count}`;
    case 'encender_protesta':
      return done
        ? '¡Listo! Habla con el líder (diamante dorado)'
        : `Acércate y mantén pulsado USAR en cada punto${count}`;
    case 'marcha_recoleccion':
    default:
      return done
        ? '¡Objetivo listo! Habla con el líder (diamante dorado)'
        : `Sigue la flecha amarilla y recoge objetivos${count}`;
  }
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
  onSkipRadioSong,
  onSelectRadio,
  onCycleTime,
  onStartGig,
  onUseStall,
  onUseAttraction,
  onUseChaos,
  onUseTransit,
  onToggleCinematic,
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
  useEffect(() => {
    onPhoneOpenChange?.(phoneOpen);
  }, [phoneOpen, onPhoneOpenChange]);

  const [emoteWheelOpen, setEmoteWheelOpen] = useState(false);
  const [vehicleWheelOpen, setVehicleWheelOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [activeLoreCard, setActiveLoreCard] = useState<{ title: string; subtitle: string; fact: string } | null>(null);
  const [photoFilter, setPhotoFilter] = useState<'none' | 'andino' | 'neon' | 'retro'>('none');

  const photoModeRef = useRef<HTMLDivElement | null>(null);
  const photoProRef = useRef<HTMLDivElement | null>(null);
  const phoneWrapRef = useRef<HTMLDivElement | null>(null);

  const closePhotoMode = useCallback(() => {
    setPhotoMode(false);
    onSetPostcardPose?.(null);
  }, [onSetPostcardPose]);

  const closeAllHudModals = useCallback(() => {
    setPhoneOpen(false);
    setVehicleWheelOpen(false);
    setEmoteWheelOpen(false);
    setActiveLoreCard(null);
    setStatsOpen(false);
    setPhotoMode((wasOpen) => {
      if (wasOpen) onSetPostcardPose?.(null);
      return false;
    });
  }, [onSetPostcardPose]);

  const openPhone = useCallback(() => {
    closeAllHudModals();
    onClearInputs?.();
    setPhoneOpen(true);
  }, [closeAllHudModals, onClearInputs]);

  const openVehicleWheel = useCallback(() => {
    closeAllHudModals();
    onClearInputs?.();
    setVehicleWheelOpen(true);
  }, [closeAllHudModals, onClearInputs]);

  const openLoreCard = useCallback(
    (card: { title: string; subtitle: string; fact: string } | null) => {
      if (!card) {
        setActiveLoreCard(null);
        return;
      }
      closeAllHudModals();
      onClearInputs?.();
      setActiveLoreCard(card);
    },
    [closeAllHudModals, onClearInputs],
  );

  const openPhotoMode = useCallback(() => {
    closeAllHudModals();
    onClearInputs?.();
    setPhotoMode(true);
  }, [closeAllHudModals, onClearInputs]);

  // En modo foto arranca con el mismo filtro que se venía viendo (y se puede cambiar).
  const photoProOn = Boolean(hud.photoMode);
  useEffect(() => {
    if (!photoProOn) return;
    const root = document.documentElement;
    if (root.classList.contains('neon')) setPhotoFilter('neon');
    root.classList.add('photo-pro');
    return () => root.classList.remove('photo-pro');
  }, [photoProOn]);

  const openStats = useCallback(() => {
    closeAllHudModals();
    onClearInputs?.();
    setStatsOpen(true);
  }, [closeAllHudModals, onClearInputs]);
  const compassPress = useLongPress(openStats, openStats);

  useOverlay(photoMode, closePhotoMode, photoModeRef);
  useOverlay(Boolean(hud.photoMode), () => onTogglePhotoPro?.(), photoProRef);
  useOverlay(phoneOpen, () => setPhoneOpen(false), phoneWrapRef);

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
  const photoFilterCss =
    photoFilter === 'andino'
      ? 'contrast(1.12) saturate(1.25) sepia(0.18)'
      : photoFilter === 'neon'
        ? 'contrast(1.2) saturate(1.45) hue-rotate(-14deg)'
        : photoFilter === 'retro'
          ? 'contrast(1.06) sepia(0.35) saturate(0.85)'
          : 'none';
  const [clipState, setClipState] = useState<ClipRecorderState>(() => clipRecorder.getState());
  const [introToastEra, setIntroToastEra] = useState<number | null>(null);

  useEffect(() => clipRecorder.subscribe(setClipState), []);
  const [briefingLeaving, setBriefingLeaving] = useState(false);
  const leaveTimer = useRef<number | null>(null);

  // La tarjeta de misión se encoge hacia la píldora del objetivo antes de irse.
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
      openPhotoMode();
      onConsumePhotoRequest?.();
    }
  }, [photoRequest, openPhotoMode, onConsumePhotoRequest]);

  const handleTapEmote = () => {
    if (emoteWheelOpen) {
      setEmoteWheelOpen(false);
    } else {
      closeAllHudModals();
      onClearInputs?.();
      setEmoteWheelOpen(true);
    }
  };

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
      <div
        ref={photoModeRef}
        className="fixed inset-0 z-50 pointer-events-auto flex flex-col justify-between p-4 sm:p-6"
        onClick={closePhotoMode}
        aria-label="Salir de modo postal"
      >
        {/* B4 — Marco Postal del Ecuador */}
        <div className="pointer-events-none fixed inset-3 sm:inset-5 border-[6px] border-[#fef3c7] rounded-xl shadow-[0_0_0_2px_rgba(15,23,42,0.85),inset_0_0_24px_rgba(0,0,0,0.45)]" />
        <div className="relative z-10 flex items-start justify-between px-3 pt-2">
          <div className="bg-[var(--paper)] text-[var(--ink)] px-3 py-1.5 rounded border-2 border-[var(--ink)] shadow-[3px_3px_0_rgba(0,0,0,0.85)] -rotate-1">
            <div className="text-[10px] font-bold uppercase tracking-widest text-rose-700">
              Postal del Ecuador · {hud.yearLabel}
            </div>
            <div className="font-headline uppercase text-lg leading-tight">{hud.locationLabel}</div>
          </div>
          <div className="w-12 h-14 rounded bg-[#fef3c7] border-2 border-dashed border-slate-900 flex flex-col items-center justify-center shadow rotate-2">
            <div className="w-8 h-1.5 bg-yellow-400" />
            <div className="w-8 h-1 bg-blue-700" />
            <div className="w-8 h-1 bg-red-600" />
            <span className="text-[8px] font-black text-slate-900 mt-1">ECU</span>
          </div>
        </div>

        {/* Selector de poses ecuatorianas (no cierra el modo postal al tocar) */}
        <div
          className="hud-dock relative z-10 self-center mb-3 flex-wrap justify-center !overflow-visible"
          role="toolbar"
          aria-label="Poses de la postal"
          onClick={(e) => e.stopPropagation()}
        >
          {(
            [
              ['saludo', 'Saludo'],
              ['guitarra', 'Guitarra'],
              ['gol', '¡Gol!'],
              ['baile', 'Baile'],
            ] as Array<[PostcardPose, string]>
          ).map(([pose, label]) => (
            <button
              key={pose}
              type="button"
              aria-pressed={hud.postcardPose === pose}
              onClick={() => onSetPostcardPose?.(hud.postcardPose === pose ? null : pose)}
              className={`hud-dock-btn !px-2.5 font-headline uppercase tracking-wide !text-[14px] !font-normal ${
                hud.postcardPose === pose ? 'is-on' : ''
              }`}
              style={{ '--dock-accent': 'var(--ec-yellow)' } as CSSProperties}
            >
              {label}
            </button>
          ))}
          <span className="hud-dock-sep" aria-hidden="true" />
          <Button
            variant="success"
            size="sm"
            icon={Camera}
            className="!h-[34px] !text-[14px] mx-0.5"
            onClick={() => {
              onCapturePhotoPro?.('none');
              onPhotoTaken?.();
            }}
          >
            Capturar
          </Button>
          <button
            type="button"
            onClick={closePhotoMode}
            className="hud-dock-btn is-icon is-exit"
            title="Salir"
            aria-label="Salir del modo postal"
          >
            <StopSign />
          </button>
        </div>
      </div>
    );
  }
  const mods = getPlayerUpgradeModifiers(unlockedUpgrades);
  const marchCost = computeAdjustedActionCost(
    Math.round(50 * mods.protestCostMult),
    hud.protestCostModifier,
  );
  const megaCost = computeAdjustedActionCost(
    Math.round(65 * mods.protestCostMult),
    hud.protestCostModifier,
  );
  const healCost = 40;

  const integrityColor =
    hud.integridad >= 65 ? '#10b981' : hud.integridad <= 35 ? '#ef4444' : '#f59e0b';

  if (hud.cutscene) {
    return (
      <CutsceneOverlay
        key={`${hud.cutscene.kind}-${hud.cutscene.caption}`}
        cutscene={hud.cutscene}
        onSkip={onSkipCutscene}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between safe-hud">
      {/* Subtle cinematic letterbox bars when Cinematic Chase Camera is active */}
      {hud.cinematicCam && (
        <>
          <div className="fixed top-0 inset-x-0 h-6 bg-black/85 pointer-events-none z-0" />
          <div className="fixed bottom-0 inset-x-0 h-6 bg-black/85 pointer-events-none z-0" />
        </>
      )}

      {/* Low HP / Blackout / Stealth edge vignette */}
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

      {/* Touch/mouse swipe-to-look layer for First-Person AND 360° Free Orbit camera */}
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

      {/* TOP FLOATING STRIP (zero bulky cards!) */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        {/* Top-Left: brújula pegada a la esquina + tarjeta de estado a su lado */}
        <div className={`hud-corner shrink-0 ${hud.openWorld || (showMinimap && hud.minimap) ? 'has-map' : ''}`}>
          {/* Solo los corazones: el resto se ve al mantener presionado el mapa (o tocando aquí) */}
          <button
            type="button"
            className="hud-hearts pointer-events-auto"
            onClick={openStats}
            aria-label={`Vidas ${hud.hp} de ${hud.maxHp}. Ver estadísticas`}
          >
            {Array.from({ length: hud.maxHp }).map((_, i) => (
              <HeartIcon key={i} filled={i < hud.hp} />
            ))}
          </button>

          {hud.openWorld && <WorldMap world={hud.openWorld} onFastTravel={onFastTravel} onHold={openStats} />}

          {/* Brújula: tú eres la flecha, ★ el objetivo, puntos rojos los represores */}
          {showMinimap && hud.minimap && (
            <button type="button" className="hud-map pointer-events-auto" aria-label="Brújula. Ver estadísticas" {...compassPress}>
              <div className="hud-map-inner" aria-hidden="true">
              <span className="hud-map-north">N</span>
              {hud.minimap.enemies.map((en, i) => {
                const dx = ((en.x - hud.minimap!.px) / 24) * 28;
                const dz = ((en.z - hud.minimap!.pz) / 24) * 28;
                return (
                  <span
                    key={i}
                    className="hud-map-enemy"
                    style={{ left: `${50 + Math.max(-40, Math.min(40, dx))}%`, top: `${50 + Math.max(-40, Math.min(40, dz))}%` }}
                  />
                );
              })}
              {hud.minimap.target && (
                <Star
                  className="hud-map-target"
                  style={{
                    left: `${50 + Math.max(-38, Math.min(38, ((hud.minimap.target.x - hud.minimap.px) / 24) * 28))}%`,
                    top: `${50 + Math.max(-38, Math.min(38, ((hud.minimap.target.z - hud.minimap.pz) / 24) * 28))}%`,
                  }}
                />
              )}
              <svg
                viewBox="0 0 20 20"
                className="hud-map-player"
                style={{ transform: `translate(-50%, -50%) rotate(${Math.PI - hud.minimap.facing}rad)` }}
              >
                <path d="M10 2 17 17 10 13 3 17Z" fill="var(--ec-yellow)" stroke="#111" strokeWidth="2" strokeLinejoin="round" />
              </svg>
              </div>
            </button>
          )}
        </div>

        {/* Top-Center: Dynamic Floating Objective / Timer / Wave / Event / Combo / Minigame */}
        <div className="flex flex-col items-center gap-1.5 flex-1 min-w-0">
          {!hud.isFreeRoam && introToastEra === hud.eraIndex && hud.missionSummary ? (
            /* Una sola tarjeta: la misión completa al empezar; luego se encoge en el objetivo */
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
            <>
              {/* Música (pastilla desplegable) y barra de acciones en una sola fila */}
              <div className="hud-topbar">
              <NowPlayingCard radio={vehicle ? hud.radio : null} onNextRadio={onNextRadio} onSkip={onSkipRadioSong} />
              <div className="hud-dock pointer-events-auto" role="toolbar" aria-label="Acciones del mundo abierto">
                {hud.timeOfDay && (
                  <button
                    type="button"
                    onClick={onCycleTime}
                    className="hud-dock-btn is-clock"
                    style={{ '--dock-accent': '#38bdf8' } as CSSProperties}
                    title="Cambiar hora"
                    aria-label={`Hora ${hud.timeOfDay.clockText}. Cambiar hora`}
                  >
                    <Clock />
                    <span className="hud-led">
                      {hud.timeOfDay.clockText.split(':')[0]}
                      <span className="hud-led-colon">:</span>
                      {hud.timeOfDay.clockText.split(':')[1]}
                    </span>
                  </button>
                )}
                {onTogglePhotoPro && (
                  <button
                    type="button"
                    onClick={onTogglePhotoPro}
                    className={`hud-dock-btn ${hud.photoMode ? 'is-on' : ''}`}
                    style={{ '--dock-accent': '#a78bfa' } as CSSProperties}
                    aria-pressed={!!hud.photoMode}
                    aria-label="Modo Foto PRO"
                  >
                    <Camera />
                    <span className="hud-dock-label">Foto</span>
                  </button>
                )}
                {onSelectVehicle && !inTransit && (
                  <button
                    type="button"
                    onClick={openVehicleWheel}
                    className="hud-dock-btn"
                    style={{ '--dock-accent': '#ffd100' } as CSSProperties}
                    aria-label="Selector radial de vehículos"
                  >
                    <Car />
                    <span className="hud-dock-label">Vehículos</span>
                  </button>
                )}
                {onToggleCamera && (
                  <button
                    type="button"
                    onClick={onToggleCamera}
                    className="hud-dock-btn"
                    style={{ '--dock-accent': '#22d3ee' } as CSSProperties}
                    aria-label="Cambiar cámara 360 o primera persona"
                  >
                    <Eye />
                    <span className="hud-dock-label">{hud.cameraMode === 'first' ? '1.ª Pers.' : '360°'}</span>
                  </button>
                )}
                {!inTransit && (
                  <button
                    type="button"
                    onClick={onToggleFreeRoamVehicle}
                    className={`hud-dock-btn is-icon is-board ${vehicle ? 'is-on' : ''}`}
                    style={{ '--dock-accent': '#fb923c' } as CSSProperties}
                    title={vehicle ? 'Bajarse' : 'Subirse al vehículo'}
                    aria-label={vehicle ? 'Bajarse del vehículo' : 'Subirse al vehículo'}
                  >
                    {hud.freeRoamVehicle === 'pickup' ? (
                      <Truck />
                    ) : hud.freeRoamVehicle === 'bus' ? (
                      <Bus />
                    ) : hud.freeRoamVehicle === 'helicopter' ? (
                      <Plane />
                    ) : hud.freeRoamVehicle === 'boat' ? (
                      <Ship />
                    ) : hud.freeRoamVehicle === 'bike' ? (
                      <Bike />
                    ) : hud.freeRoamVehicle === 'moto' ? (
                      <Gauge />
                    ) : (
                      <Car />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={openPhone}
                  className="hud-dock-btn is-icon"
                  style={{ '--dock-accent': '#34d399' } as CSSProperties}
                  title="Celular"
                  aria-label="Abrir Celular"
                >
                  <Smartphone />
                </button>
                <span className="hud-dock-sep" aria-hidden="true" />
                <button
                  type="button"
                  onClick={onExitFreeRoam}
                  className="hud-dock-btn is-icon is-exit"
                  title="Salir"
                  aria-label="Salir"
                >
                  <StopSign />
                </button>
              </div>
              </div>
            </>
          )}

          <div className="flex items-center gap-1.5 flex-wrap justify-center">
            {hud.isFreeRoam && (
              <>
                {hud.wanted && hud.wanted.stars > 0 && (
                  <HudChip
                    alert
                    pulse={hud.wanted.escaping}
                    accent="var(--ec-yellow)"
                    className="gap-0.5"
                    aria-label={`Nivel de relajo: ${hud.wanted.stars} estrellas`}
                  >
                    <span className="font-headline uppercase tracking-wider text-[13px] mr-1">Relajo</span>
                    {[0, 1, 2].map((i) => (
                      <Star
                        key={i}
                        aria-hidden="true"
                        className={`w-4 h-4 ${
                          i < (hud.wanted?.stars ?? 0)
                            ? 'text-[var(--ec-yellow)] fill-[var(--ec-yellow)] drop-shadow-[1px_1px_0_#111]'
                            : 'text-white/30'
                        }`}
                      />
                    ))}
                  </HudChip>
                )}
                {vehicle && (
                  <div
                    className="taximeter"
                    role="status"
                    aria-label={`${hud.vehicleSpeedKmh ?? 0} kilómetros por hora, ${
                      hud.vehicleGear === 'R' ? 'reversa' : `marcha ${hud.vehicleGear ?? 2}`
                    }`}
                  >
                    {hud.freeRoamVehicle === 'taxi' && <span className="taximeter-flag">Libre</span>}
                    <span className="taximeter-screen">
                      <span className="taximeter-digits">{String(Math.min(999, hud.vehicleSpeedKmh ?? 0)).padStart(3, '0')}</span>
                      <span className="taximeter-unit">km/h</span>
                    </span>
                    <span
                      className={`taximeter-gear ${hud.vehicleGear === 'R' ? 'is-r' : hud.vehicleGear === 4 ? 'is-top' : ''}`}
                    >
                      {hud.vehicleGear === 'R' ? 'R' : hud.vehicleGear ?? 2}
                    </span>
                    {(hud.vehicleHealth ?? 100) < 95 && (
                      <span
                        className={`taximeter-health ${
                          (hud.vehicleHealth ?? 100) < 55 ? 'text-rose-400' : 'text-emerald-300'
                        }`}
                      >
                        <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                        {hud.vehicleHealth}%
                      </span>
                    )}
                  </div>
                )}
                {hud.activeGig && (
                  <HudChip icon={MapPin} accent="#34d399">
                    <HudChip.Value>{hud.activeGig.distanceM} m</HudChip.Value>
                  </HudChip>
                )}
                {hud.viral && hud.viral.live && (
                  <HudChip icon={Eye} accent="var(--ec-red)" className="max-w-[280px]">
                    <span className="px-1.5 py-0.5 rounded-[4px] bg-[var(--ec-red)] border-2 border-[var(--ink)] font-headline text-[11px] tracking-wider uppercase shrink-0">
                      Live
                    </span>
                    <HudChip.Value className="shrink-0 !text-[var(--ec-yellow)]">
                      {hud.viral.views >= 1000 ? `${(hud.viral.views / 1000).toFixed(1)}k` : hud.viral.views}
                    </HudChip.Value>
                    <span className="truncate text-[11px] font-semibold text-white/85">{hud.viral.comment}</span>
                  </HudChip>
                )}
                {hud.slowMoActive && (
                  <HudChip icon={Clock} accent="#a78bfa">
                    <span className="font-headline uppercase tracking-wider text-[14px]">Slow-mo</span>
                  </HudChip>
                )}
                {clipState.recording && (
                  <HudChip
                    icon={Video}
                    accent="var(--ec-red)"
                    alert
                    pulse
                    onClick={() => clipRecorder.stop()}
                    aria-label="Detener grabación"
                  >
                    <span className="font-mono-num">REC {clipState.remainingSec}s</span>
                    <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                  </HudChip>
                )}
              </>
            )}
            {hud.raceProgress !== null && (
              <HudChip icon={Flag} accent="var(--ec-yellow)">
                <span className="font-headline uppercase tracking-wide text-[14px]">{hud.raceLabel ?? 'Meta'}</span>
                <HudChip.Meter value={hud.raceProgress} />
                <HudChip.Value>{Math.round(hud.raceProgress * 100)}%</HudChip.Value>
              </HudChip>
            )}
            {hud.soccerScoreText && (
              <HudChip icon={Trophy} accent="var(--ec-yellow)">
                <HudChip.Value className="text-[17px]">{hud.soccerScoreText}</HudChip.Value>
              </HudChip>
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
              <HudChip icon={Swords} accent="#fb7185">
                <span className="font-headline uppercase tracking-wide text-[14px]">Oleada</span>
                <HudChip.Value>
                  {hud.waveInfo.current}/{hud.waveInfo.total}
                </HudChip.Value>
                <HudChip.Sep />
                <span className="font-mono-num">
                  {hud.waveInfo.defeated}/{hud.waveInfo.needed}
                </span>
              </HudChip>
            )}

            {hud.speedBoostActive && (
              <HudChip icon={Zap} accent="#22d3ee">
                <span className="font-headline uppercase tracking-wider text-[14px] text-[#22d3ee]">Turbo</span>
              </HudChip>
            )}
          </div>

          {hud.activeEventBanner && (
            <HudChip key={hud.activeEventBanner.id} icon={Star} accent={hud.activeEventBanner.color} className="modal-panel">
              <span className="font-headline uppercase tracking-wide text-[14px]" style={{ color: hud.activeEventBanner.color }}>
                {hud.activeEventBanner.title}
              </span>
            </HudChip>
          )}
          {hud.comboCount >= 2 && !hud.isMemorial && (
            <HudChip icon={Flame} accent="var(--ec-yellow)">
              <span className="font-headline uppercase text-[17px] leading-none tracking-wide text-[var(--ec-yellow)]">
                x{hud.comboCount} combo
              </span>
              <span className="hud-meter !w-12" aria-hidden="true">
                <span style={{ transform: `scaleX(${hud.comboTimerRatio})` }} />
              </span>
            </HudChip>
          )}

          {hud.stealthAlertRatio > 0.03 && (
            <HudChip
              icon={Eye}
              accent={hud.stealthAlertRatio > 0.7 ? 'var(--ec-red)' : 'var(--ec-yellow)'}
              alert={hud.stealthAlertRatio > 0.7}
              aria-label="Alerta de los guardias"
            >
              <HudChip.Meter value={hud.stealthAlertRatio} />
            </HudChip>
          )}

          {hud.zoneActive && hud.zoneLabel && (
            <HudChip icon={Target} accent="var(--ec-yellow)">
              <span className="font-headline uppercase tracking-wide text-[14px] max-w-[140px] truncate">{hud.zoneLabel}</span>
              <HudChip.Meter value={hud.zoneProgress} />
              <HudChip.Value>{Math.round(hud.zoneProgress * 100)}%</HudChip.Value>
            </HudChip>
          )}

          {hud.channelProgress > 0 && (
            <HudChip icon={Hand} accent="#34d399">
              <HudChip.Meter value={hud.channelProgress} />
              <HudChip.Value>{Math.round(hud.channelProgress * 100)}%</HudChip.Value>
            </HudChip>
          )}

          {/* PRECISION TIMING BAR MINIGAME */}
          {hud.timingGame?.active && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onTapTiming();
              }}
              className="pointer-events-auto poster-panel px-4 py-2.5 flex flex-col items-center gap-1.5 mt-2 active:translate-x-[2px] active:translate-y-[2px]"
            >
              <div className="flex items-center justify-between w-52 sm:w-64 text-[12px] font-bold">
                <span className="font-headline uppercase tracking-wide text-[15px] text-[var(--ec-yellow)] truncate">{hud.timingGame.label}</span>
                <span className="font-mono-num text-emerald-300">
                  {hud.timingGame.hits}/{hud.timingGame.needed}
                </span>
              </div>
              <div className="relative w-52 sm:w-64 h-5 bg-white/10 rounded-md overflow-hidden border-2 border-[var(--ink)] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.25)]">
                <div
                  className="absolute inset-y-0 bg-[#1f9d55] border-x-2 border-[var(--ink)]"
                  style={{
                    left: `${hud.timingGame.zoneStart * 100}%`,
                    width: `${(hud.timingGame.zoneEnd - hud.timingGame.zoneStart) * 100}%`,
                  }}
                />
                <div
                  className="absolute top-0 bottom-0 w-2 bg-white border-x-2 border-[var(--ink)] -translate-x-1/2"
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

        {/* Top-Right: sello del capítulo (solo en capítulos) + emotes + pausa */}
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
            {/* Gesto rápido (saludo / baile / bandera): acción del juego, por eso queda a mano */}
            {canEmote && (
              <button
                type="button"
                onClick={handleTapEmote}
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

      {/* BOTTOM CONTEXTUAL PROMPT (minimal pill) */}
      {!hud.photoMode && (
      <div className={`relative z-30 flex flex-col items-center gap-2 mt-auto ${showTouch ? 'mb-16 sm:mb-20' : 'mb-2'}`}>
        <div className="flex items-center gap-2 flex-wrap justify-center">
          {hud.nearbyVehiclePrompt && onBoardVehicle && (
            <Button variant="success" size="sm" icon={Car} onClick={onBoardVehicle} className="pointer-events-auto">
              {hud.nearbyVehiclePrompt}
            </Button>
          )}
          {hud.nearbyStallPrompt && onUseStall && (
            <Button variant="info" size="sm" onClick={onUseStall} className="pointer-events-auto">
              {hud.nearbyStallPrompt}
            </Button>
          )}
          {hud.nearbyAttractionPrompt && onUseAttraction && (
            <Button variant="primary" size="sm" onClick={onUseAttraction} className="pointer-events-auto">
              {hud.nearbyAttractionPrompt}
            </Button>
          )}
          {hud.nearbyChaosPrompt && onUseChaos && (
            <Button variant="info" size="sm" onClick={onUseChaos} className="pointer-events-auto">
              {hud.nearbyChaosPrompt}
            </Button>
          )}
          {hud.nearbyTransitPrompt && onUseTransit && (
            <Button variant="success" size="sm" onClick={onUseTransit} className="pointer-events-auto">
              {hud.nearbyTransitPrompt}
            </Button>
          )}
          {hud.nearCoders && onRevealCoders && (
            <Button variant="dark" size="sm" icon={Eye} iconClassName="text-fuchsia-300" onClick={onRevealCoders} className="pointer-events-auto">
              Ver
            </Button>
          )}
          {hud.nearSoapboxStart && onStartSoapboxRace && (
            <Button variant="danger" size="sm" icon={Flame} onClick={onStartSoapboxRace} className="pointer-events-auto">
              Bajada en coches de madera
            </Button>
          )}
          {hud.nearbyLorePlaque && !activeLoreCard && (
            <Button
              variant="secondary"
              size="sm"
              icon={BookOpen}
              onClick={() => openLoreCard(hud.nearbyLorePlaque ?? null)}
              className="pointer-events-auto max-w-[min(360px,90vw)]"
            >
              <span className="truncate">Historia: {hud.nearbyLorePlaque.title}</span>
            </Button>
          )}
          {hud.nearbyPrompt && !hud.timingGame?.active && (
            <Button variant="primary" size="sm" onClick={onInteract} className="pointer-events-auto">
              {hud.nearbyPrompt}
            </Button>
          )}
          {hud.isFreeRoam && hud.nearbyPed && !vehicle && (
            <>
              <Button variant="success" size="sm" icon={Hand} onClick={onGreetPed} className="pointer-events-auto">
                Saludar
              </Button>
              <Button variant="danger" size="sm" icon={Angry} onClick={onProvokePed} className="pointer-events-auto">
                Cachondear
              </Button>
            </>
          )}
        </div>

        {/* Minimal Desktop Action Strip (hidden on touch/Android where TouchControls appear) */}
        {!showTouch && vehicle && (
          <VehicleControls
            vehicle={vehicle}
            touch={false}
            gear={hud.vehicleGear}
            radioLabel={hud.radio?.freq}
            onInput={onVehicleInput}
            onSetGear={onSetVehicleGear}
            onHorn={onVehicleHorn}
            onNextRadio={onNextRadio}
            onExit={onExitVehicle}
          />
        )}
        {!showTouch && !vehicle && (
          <div className="pointer-events-auto flex items-center gap-2">
            <Button variant="info" size="sm" onClick={onInteract}>
              Voz / Usar
            </Button>
            {!hud.isMemorial && (
              <>
                <Button
                  variant="success"
                  size="sm"
                  disabled={hud.walletPlatica < marchCost || hud.marchReadyRatio < 0.99}
                  onClick={() => onProtestAction(1)}
                >
                  Marcha <span className="font-mono-num">${marchCost}</span>
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  disabled={hud.walletPlatica < megaCost || hud.megaReadyRatio < 0.99}
                  onClick={() => onProtestAction(2)}
                >
                  Cacerolazo <span className="font-mono-num">${megaCost}</span>
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={hud.walletPlatica < healCost || hud.healReadyRatio < 0.99}
                  onClick={() => onProtestAction(3)}
                >
                  Encebollado <span className="font-mono-num">${healCost}</span>
                </Button>
              </>
            )}
          </div>
        )}
      </div>
      )}

      {/* TUTORIAL PREVIO OBLIGATORIO POR MINIJUEGO ARCADE */}
      {arcadeTutorialMode && (
        <div className="modal-backdrop fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 pointer-events-auto">
          <div className="modal-panel poster-panel w-full max-w-md overflow-hidden">
            <div className="tricolor h-1.5" aria-hidden="true" />
            <div className="p-4 sm:p-5">
            <span className="sticker px-2 py-0.5 text-[12px] font-headline uppercase tracking-widest -rotate-1">
              Tutorial del minijuego
            </span>
            <h3 className="font-headline uppercase text-2xl text-white mt-2">
              {arcadeTutorialMode === 'ecuavoley' ? 'Ecuavóley 3D · 3 vs 3 Oficial' : 'Coches de Madera · Calles de Quito'}
            </h3>
            {arcadeTutorialMode === 'ecuavoley' ? (
              <ul className="mt-3 space-y-1.5 text-[13px] text-white/85 leading-snug">
                <li>• <strong>Equipo 3 vs 3:</strong> tú eres el Colocador; tu Servidor y Volador IA también reciben, te alzan y rematan.</li>
                <li>• <strong>Botón ALZAR (azul):</strong> da una asistencia alta a tu compañero para que ataque.</li>
                <li>• <strong>Botón COLOCAR (verde) / GANCHO (dorado):</strong> cruza la bola sobre la red alta (2,85 m).</li>
                <li>• <strong>Reglas oficiales:</strong> máximo <strong>3 toques</strong> por lado, bola fuera es falta, solo quien saca anota <strong>PUNTO</strong> (si gana el receptor es <strong>¡CAMBIO!</strong>). Gana quien llegue a <strong>12 puntos</strong>.</li>
              </ul>
            ) : (
              <ul className="mt-3 space-y-1.5 text-[13px] text-white/85 leading-snug">
                <li>• <strong>Circuito urbano real:</strong> recorre las calles en S y L de Quito sin chocar contra las casas coloniales.</li>
                <li>• <strong>Botón TURBO (dorado):</strong> aceleración en rectas · <strong>FRENO (azul):</strong> derrapa en curvas cerradas.</li>
                <li>• <strong>Botón EMPUJE (rojo):</strong> choca lateralmente a los rivales; ellos también cometen errores y chocan entre sí o contra casas.</li>
                <li>• <strong>Meta:</strong> cruza los aros en orden por <strong>2 vueltas</strong> y sube al podio.</li>
              </ul>
            )}
            <Button variant="primary" size="md" fullWidth onClick={onDismissArcadeTutorial} className="mt-4" autoFocus>
              ¡Entendido · Empezar!
            </Button>
            </div>
          </div>
        </div>
      )}

      {/* TOUCH CONTROLS (Phones & Tablets) */}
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

      {/* Active Bajada en Coches de Madera HUD Pill (position 1..4 + CP + timer) */}
      {hud.soapboxRace && !hud.photoMode && (
        <HudChip icon={Flame} accent="var(--ec-red)" className="fixed top-14 left-1/2 -translate-x-1/2 z-20 pointer-events-auto gap-2.5">
          <HudChip.Value className="!text-[var(--ec-yellow)] text-[17px]">
            {hud.soapboxRace.position}.º / {hud.soapboxRace.totalRacers}
          </HudChip.Value>
          <HudChip.Sep />
          <span className="font-mono-num">
            CP {hud.soapboxRace.checkpointIdx + 1}/{hud.soapboxRace.totalCheckpoints}
          </span>
          <HudChip.Sep />
          <span className="font-mono-num text-cyan-300">{hud.soapboxRace.elapsedSec.toFixed(1)}s</span>
          {onCancelSoapboxRace && (
            <button type="button" onClick={onCancelSoapboxRace} className="hud-chip-close" aria-label="Cancelar bajada">
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </HudChip>
      )}

      {/* Active Street Race Timer & Checkpoint Pill */}
      {hud.activeRace && !hud.photoMode && (
        <HudChip icon={Flag} accent="var(--ec-yellow)" className="fixed top-14 left-1/2 -translate-x-1/2 z-20 pointer-events-auto gap-2.5">
          <span className="font-headline uppercase tracking-wide text-[15px] text-[var(--ec-yellow)]">{hud.activeRace.raceName}</span>
          <HudChip.Sep />
          <span className="font-mono-num">
            CP {hud.activeRace.checkpointIdx + 1}/{hud.activeRace.totalCheckpoints}
          </span>
          <HudChip.Sep />
          <span className="font-mono-num text-cyan-300">{hud.activeRace.elapsedSec.toFixed(1)}s</span>
          {onCancelStreetRace && (
            <button type="button" onClick={onCancelStreetRace} className="hud-chip-close" aria-label="Cancelar carrera">
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </HudChip>
      )}

      {/* MODO FOTO PRO Overlay */}
      {hud.photoMode && (
        <div ref={photoProRef} className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-end items-center pb-5 px-3">
          {photoFilter !== 'none' && (
            <div
              className="fixed inset-0 pointer-events-none"
              style={{ backdropFilter: photoFilterCss }}
            />
          )}
          <div className="hud-dock relative z-10 pointer-events-auto flex-wrap justify-center !overflow-visible" role="toolbar" aria-label="Modo foto">
            <button
              type="button"
              onClick={() => onAdjustPhotoCam?.(-0.35, 0, 0)}
              className="hud-dock-btn is-icon"
              style={{ '--dock-accent': '#38bdf8' } as CSSProperties}
              aria-label="Girar cámara izquierda"
            >
              <ChevronLeft />
            </button>
            <button
              type="button"
              onClick={() => onAdjustPhotoCam?.(0.35, 0, 0)}
              className="hud-dock-btn is-icon"
              style={{ '--dock-accent': '#38bdf8' } as CSSProperties}
              aria-label="Girar cámara derecha"
            >
              <ChevronRight />
            </button>
            <button
              type="button"
              onClick={() => onAdjustPhotoCam?.(0, 0, -1.5)}
              className="hud-dock-btn is-icon"
              style={{ '--dock-accent': '#22d3ee' } as CSSProperties}
              aria-label="Acercar"
            >
              <ZoomIn />
            </button>
            <button
              type="button"
              onClick={() => onAdjustPhotoCam?.(0, 0, 1.5)}
              className="hud-dock-btn is-icon"
              style={{ '--dock-accent': '#22d3ee' } as CSSProperties}
              aria-label="Alejar"
            >
              <ZoomOut />
            </button>
            <span className="hud-dock-sep" aria-hidden="true" />
            <div role="radiogroup" aria-label="Filtro" className="flex items-center gap-[3px]">
              {(['none', 'andino', 'neon', 'retro'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  role="radio"
                  aria-checked={photoFilter === f}
                  onClick={() => setPhotoFilter(f)}
                  className={`hud-dock-btn !px-2.5 font-headline uppercase tracking-wide !text-[14px] !font-normal ${photoFilter === f ? 'is-on' : ''}`}
                  style={{ '--dock-accent': '#a78bfa' } as CSSProperties}
                >
                  {f === 'none' ? 'Natural' : f === 'andino' ? 'Andino' : f === 'neon' ? 'Neón' : '90s'}
                </button>
              ))}
            </div>
            <span className="hud-dock-sep" aria-hidden="true" />
            <Button
              variant="success"
              size="sm"
              icon={Download}
              className="!h-[34px] !text-[14px] mx-0.5"
              onClick={() => {
                onCapturePhotoPro?.(photoFilterCss);
                onPhotoTaken?.();
              }}
            >
              Guardar PNG
            </Button>
            <button
              type="button"
              onClick={() => onTogglePhotoPro?.()}
              className="hud-dock-btn is-icon is-exit"
              title="Salir"
              aria-label="Salir del modo foto"
            >
              <StopSign />
            </button>
          </div>
        </div>
      )}

      <div className="contents pointer-events-auto">
        <Modal open={statsOpen} title="Estadísticas" size="sm" onClose={() => setStatsOpen(false)}>
          <dl className="hud-sheet">
            <div>
              <dt>Vidas</dt>
              <dd className="flex gap-1">
                {Array.from({ length: hud.maxHp }).map((_, i) => (
                  <HeartIcon key={i} filled={i < hud.hp} />
                ))}
              </dd>
            </div>
            <div>
              <dt>
                <Shield aria-hidden="true" style={{ color: integrityColor }} />
                Integridad
              </dt>
              <dd>
                <span className="hud-meter" aria-hidden="true">
                  <span style={{ backgroundColor: integrityColor, transform: `scaleX(${Math.max(0.03, hud.integridad / 100)})` }} />
                </span>
                <span className="hud-meter-value">{Math.round(hud.integridad)}%</span>
              </dd>
            </div>
            {!hud.isMemorial && (
              <>
                <div className={hud.ultimateRatio >= 0.99 ? 'hud-meter-row is-ready' : ''}>
                  <dt>
                    <Flame aria-hidden="true" className="text-[var(--ec-yellow)]" />
                    Furia
                  </dt>
                  <dd>
                    <span className="hud-meter hud-meter-fury" aria-hidden="true">
                      <span style={{ transform: `scaleX(${Math.max(0.02, hud.ultimateRatio)})` }} />
                    </span>
                    <span className="hud-meter-value">
                      {hud.ultimateRatio >= 0.99 ? '¡YA!' : `${Math.round(hud.ultimateRatio * 100)}%`}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt>
                    <Coins aria-hidden="true" className="text-[#7ee2a8]" />
                    Plata
                  </dt>
                  <dd className="font-mono-num" data-testid="hud-wallet">${hud.walletPlatica}</dd>
                </div>
                <div>
                  <dt>
                    <Star aria-hidden="true" className="text-[var(--ec-yellow)]" />
                    Puntos
                  </dt>
                  <dd className="font-mono-num">{hud.score}</dd>
                </div>
                {hud.alliesCount > 0 && (
                  <div>
                    <dt>
                      <Users aria-hidden="true" className="text-[#8cc8ff]" />
                      Aliados
                    </dt>
                    <dd className="font-mono-num">{hud.alliesCount}</dd>
                  </div>
                )}
              </>
            )}
          </dl>
        </Modal>
      </div>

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
              openPhotoMode();
              onPhotoTaken?.();
            }}
          />
        </div>
      )}

      {/* 3 Programmers synchronized "PRÓXIMAMENTE" reveal overlay */}
      {hud.codersRevealing && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-30 pointer-events-none poster-panel modal-panel px-5 py-2.5 text-center">
          <div className="text-[11px] font-bold uppercase tracking-widest text-fuchsia-300">
            Los 3 programadores giran sus laptops
          </div>
          <div className="font-headline uppercase text-[26px] leading-none tracking-wide text-[var(--ec-yellow)] mt-1">
            Próximamente…
          </div>
        </div>
      )}

      {/* Ficha de museo de las placas históricas: se cierra tocando fuera, con Escape o con la X */}
      <Modal
        open={Boolean(activeLoreCard)}
        bare
        size="sm"
        title={activeLoreCard?.title ?? 'Dato histórico'}
        onClose={() => setActiveLoreCard(null)}
      >
        {activeLoreCard && (
          <article className="plaque">
            <div className="tricolor h-2" aria-hidden="true" />
            <div className="relative z-[1] px-5 pt-4 pb-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <span className="plaque-kicker">
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  {activeLoreCard.subtitle}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveLoreCard(null)}
                  className="poster-btn poster-btn-dark w-10 h-10 p-0 -mt-1 -mr-1 shrink-0"
                  aria-label="Cerrar dato histórico"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <h3 className="plaque-title">{activeLoreCard.title}</h3>
              <p className="plaque-fact">{activeLoreCard.fact}</p>
              <Button variant="primary" size="md" fullWidth onClick={() => setActiveLoreCard(null)} autoFocus>
                Entendido
              </Button>
            </div>
          </article>
        )}
      </Modal>

      <EmoteWheelModal
        open={emoteWheelOpen}
        onSelect={(em) => onQuickEmote?.(em)}
        onClose={() => setEmoteWheelOpen(false)}
      />

      {hud.isFreeRoam && onSelectVehicle && (
        <VehicleWheelModal
          open={vehicleWheelOpen}
          current={hud.freeRoamVehicle ?? 'foot'}
          onSelect={(v) => onSelectVehicle(v)}
          onClose={() => setVehicleWheelOpen(false)}
        />
      )}
    </div>
  );
}
