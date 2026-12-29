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
  const [activeLoreCard, setActiveLoreCard] = useState<{ title: string; subtitle: string; fact: string } | null>(null);
  const [photoFilter, setPhotoFilter] = useState<'none' | 'andino' | 'neon' | 'retro'>('none');

  const photoModeRef = useRef<HTMLDivElement | null>(null);
  const photoProRef = useRef<HTMLDivElement | null>(null);
  const phoneWrapRef = useRef<HTMLDivElement | null>(null);
  const vehicleWheelWrapRef = useRef<HTMLDivElement | null>(null);
  const emoteWheelWrapRef = useRef<HTMLDivElement | null>(null);
  const loreCardRef = useRef<HTMLDivElement | null>(null);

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
          <div className="bg-[#fef3c7] text-slate-950 px-3 py-1.5 rounded border-2 border-slate-900 shadow -rotate-1">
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
          className="relative z-10 self-center mb-3 flex items-center gap-1.5 bg-slate-950/80 backdrop-blur px-2.5 py-1.5 rounded-full border border-amber-400/50"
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
              onClick={() => onSetPostcardPose?.(hud.postcardPose === pose ? null : pose)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition ${
                hud.postcardPose === pose
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              onCapturePhotoPro?.('none');
              onPhotoTaken?.();
            }}
            className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center gap-1 ml-1"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Capturar</span>
          </button>
          <button
            type="button"
            onClick={closePhotoMode}
            className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-600 text-white ml-1"
          >
            Salir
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
          <div
            className="hud-card"
            role="group"
            aria-label={`Vidas ${hud.hp} de ${hud.maxHp}. Integridad ${Math.round(hud.integridad)}%`}
          >
            <div className="flex items-center gap-[3px]">
              {Array.from({ length: hud.maxHp }).map((_, i) => (
                <HeartIcon key={i} filled={i < hud.hp} />
              ))}
            </div>
            <div className="hud-meter-row">
              <Shield className="w-3.5 h-3.5 shrink-0" style={{ color: integrityColor }} aria-hidden="true" />
              <span className="hud-meter" aria-hidden="true">
                <span
                  style={{
                    backgroundColor: integrityColor,
                    transform: `scaleX(${Math.max(0.03, hud.integridad / 100)})`,
                  }}
                />
              </span>
              <span className="hud-meter-value">{Math.round(hud.integridad)}%</span>
            </div>
            {!hud.isMemorial && (
              <>
                <div className={`hud-meter-row ${hud.ultimateRatio >= 0.99 ? 'is-ready' : ''}`}>
                  <Flame className="w-3.5 h-3.5 shrink-0 text-[var(--ec-yellow)]" aria-hidden="true" />
                  <span className="hud-meter hud-meter-fury" aria-hidden="true">
                    <span style={{ transform: `scaleX(${Math.max(0.02, hud.ultimateRatio)})` }} />
                  </span>
                  <span className="hud-meter-value">
                    {hud.ultimateRatio >= 0.99 ? '¡YA!' : `${Math.round(hud.ultimateRatio * 100)}%`}
                  </span>
                </div>
                <div className="hud-stats font-mono-num">
                  <span className="text-[#7ee2a8]" data-testid="hud-wallet" aria-label={`Plata ${hud.walletPlatica} dólares`}>
                    <Coins className="w-3.5 h-3.5" aria-hidden="true" />${hud.walletPlatica}
                  </span>
                  <span className="text-[var(--ec-yellow)]" aria-label={`Puntos ${hud.score}`}>
                    <Star className="w-3.5 h-3.5" aria-hidden="true" />{hud.score}
                  </span>
                  {hud.alliesCount > 0 && (
                    <span className="text-[#8cc8ff]" aria-label={`Aliados ${hud.alliesCount}`}>
                      <Users className="w-3.5 h-3.5" aria-hidden="true" />{hud.alliesCount}
                    </span>
                  )}
                </div>
              </>
            )}
          </div>

          {hud.openWorld && <WorldMap world={hud.openWorld} onFastTravel={onFastTravel} />}

          {/* Brújula: tú eres la flecha, ★ el objetivo, puntos rojos los represores */}
          {showMinimap && hud.minimap && (
            <div className="hud-map" aria-hidden="true">
              <div className="hud-map-inner">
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
            </div>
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
              <NowPlayingCard radio={vehicle ? hud.radio : null} onNextRadio={onNextRadio} />
              <div className="hud-dock pointer-events-auto" role="toolbar" aria-label="Acciones del mundo abierto">
                {hud.timeOfDay && (
                  <button
                    type="button"
                    onClick={onCycleTime}
                    className="hud-dock-btn"
                    style={{ '--dock-accent': '#38bdf8' } as CSSProperties}
                    title="Cambiar hora"
                    aria-label={`Hora ${hud.timeOfDay.clockText}. Cambiar hora`}
                  >
                    <Clock />
                    <span className="font-mono-num">{hud.timeOfDay.clockText}</span>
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
                    className={`hud-dock-btn is-icon ${vehicle ? 'is-on' : ''}`}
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
                  <X />
                </button>
              </div>
            </>
          )}

          <div className="flex items-center gap-1.5 flex-wrap justify-center">
            {hud.isFreeRoam && (
              <>
                {hud.wanted && hud.wanted.stars > 0 && (
                  <div
                    className={`floating-glass px-2.5 py-1 rounded-full border-rose-500/80 bg-rose-950/80 flex items-center gap-0.5 ${
                      hud.wanted.escaping ? 'animate-pulse' : ''
                    }`}
                    aria-label={`Nivel de relajo: ${hud.wanted.stars} estrellas`}
                  >
                    {[0, 1, 2].map((i) => (
                      <Star
                        key={i}
                        className={`w-3.5 h-3.5 ${
                          i < (hud.wanted?.stars ?? 0)
                            ? 'text-amber-300 fill-amber-300'
                            : 'text-white/25'
                        }`}
                      />
                    ))}
                  </div>
                )}
                {vehicle && (
                  <div className="floating-glass px-2.5 py-1 rounded-full text-[11px] font-mono-num font-black text-white border-white/25 flex items-center gap-1.5">
                    <Gauge className="w-3 h-3 text-amber-300" />
                    <span className="text-amber-300">{hud.vehicleSpeedKmh ?? 0}</span>
                    <span className={hud.vehicleGear === 'R' ? 'text-rose-400' : hud.vehicleGear === 4 ? 'text-amber-300' : 'text-sky-300'}>
                      {hud.vehicleGear === 'R' ? 'R' : `M${hud.vehicleGear ?? 2}`}
                    </span>
                    {(hud.vehicleHealth ?? 100) < 95 && (
                      <span
                        className={`flex items-center gap-0.5 ${
                          (hud.vehicleHealth ?? 100) < 55 ? 'text-rose-400' : 'text-emerald-300'
                        }`}
                      >
                        <Wrench className="w-3 h-3" />
                        {hud.vehicleHealth}%
                      </span>
                    )}
                  </div>
                )}
                {hud.activeGig && (
                  <div className="floating-glass px-2.5 py-1 rounded-full text-[11px] font-black text-emerald-300 border-emerald-400/60 flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    <span>{hud.activeGig.distanceM} m</span>
                  </div>
                )}
                {hud.viral && hud.viral.live && (
                  <div className="floating-glass px-2.5 py-1 rounded-full text-[11px] font-bold text-white border-rose-500/70 bg-rose-950/75 flex items-center gap-1.5 max-w-[260px]">
                    <span className="px-1.5 py-0.5 rounded bg-rose-600 text-[9px] font-black uppercase">LIVE</span>
                    <Eye className="w-3 h-3 text-rose-300 shrink-0" />
                    <span className="font-mono-num text-amber-300 shrink-0">
                      {hud.viral.views >= 1000 ? `${(hud.viral.views / 1000).toFixed(1)}k` : hud.viral.views}
                    </span>
                    <span className="truncate text-[10px] text-white/90">{hud.viral.comment}</span>
                  </div>
                )}
                {hud.slowMoActive && (
                  <div className="floating-glass px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider text-amber-300 border-amber-400/70">
                    SLOW-MO
                  </div>
                )}
                {clipState.recording && (
                  <button
                    type="button"
                    onClick={() => clipRecorder.stop()}
                    className="pointer-events-auto floating-glass px-2.5 py-1 rounded-full text-[11px] font-mono-num font-black text-rose-300 border-rose-500/80 bg-rose-950/80 flex items-center gap-1 animate-pulse"
                    aria-label="Detener grabación"
                  >
                    <Video className="w-3 h-3" />
                    <span>REC {clipState.remainingSec}s</span>
                    <Square className="w-2.5 h-2.5 fill-current" />
                  </button>
                )}
              </>
            )}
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
                <div
                  className="h-full bg-amber-400 origin-left"
                  style={{ transform: `scaleX(${hud.comboTimerRatio})` }}
                />
              </div>
            </div>
          )}

          {hud.stealthAlertRatio > 0.03 && (
            <div className="floating-glass px-3 py-1 rounded-full flex items-center gap-2">
              <Eye
                className={`w-3.5 h-3.5 ${
                  hud.stealthAlertRatio > 0.7 ? 'text-red-400' : 'text-amber-300'
                }`}
              />
              <div className="w-24 sm:w-32 h-1.5 bg-slate-900 rounded-full overflow-hidden">
                <div
                  className={`h-full origin-left ${
                    hud.stealthAlertRatio > 0.7 ? 'bg-red-500' : 'bg-amber-400'
                  }`}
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

          {/* PRECISION TIMING BAR MINIGAME */}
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
            <button
              type="button"
              onClick={onBoardVehicle}
              className="pointer-events-auto game-btn game-btn-emerald text-xs sm:text-sm px-4 py-1.5 shadow-xl flex items-center gap-1.5"
            >
              <Car className="w-4 h-4" />
              <span>{hud.nearbyVehiclePrompt}</span>
            </button>
          )}
          {hud.nearbyStallPrompt && onUseStall && (
            <button
              type="button"
              onClick={onUseStall}
              className="pointer-events-auto game-btn game-btn-blue text-xs sm:text-sm px-4 py-1.5 shadow-xl"
            >
              {hud.nearbyStallPrompt}
            </button>
          )}
          {hud.nearbyAttractionPrompt && onUseAttraction && (
            <button
              type="button"
              onClick={onUseAttraction}
              className="pointer-events-auto game-btn game-btn-gold text-xs sm:text-sm px-4 py-1.5 shadow-xl"
            >
              {hud.nearbyAttractionPrompt}
            </button>
          )}
          {hud.nearbyChaosPrompt && onUseChaos && (
            <button
              type="button"
              onClick={onUseChaos}
              className="pointer-events-auto game-btn game-btn-blue text-xs sm:text-sm px-4 py-1.5 shadow-xl"
            >
              {hud.nearbyChaosPrompt}
            </button>
          )}
          {hud.nearbyTransitPrompt && onUseTransit && (
            <button
              type="button"
              onClick={onUseTransit}
              className="pointer-events-auto game-btn game-btn-emerald text-xs sm:text-sm px-4 py-1.5 shadow-xl"
            >
              {hud.nearbyTransitPrompt}
            </button>
          )}
          {hud.nearCoders && onRevealCoders && (
            <button
              type="button"
              onClick={onRevealCoders}
              className="pointer-events-auto floating-glass px-4 py-1.5 rounded-full text-xs sm:text-sm font-black text-fuchsia-200 border-fuchsia-400/70 bg-fuchsia-950/75 flex items-center gap-1.5 shadow-xl"
            >
              <Eye className="w-4 h-4 text-fuchsia-300" />
              <span>Ver</span>
            </button>
          )}
          {hud.nearSoapboxStart && onStartSoapboxRace && (
            <button
              type="button"
              onClick={onStartSoapboxRace}
              className="pointer-events-auto floating-glass px-4 py-1.5 rounded-full text-xs sm:text-sm font-black text-amber-200 border-amber-400/70 bg-rose-950/80 flex items-center gap-1.5 shadow-xl"
            >
              <Flame className="w-4 h-4 text-amber-300" />
              <span>Iniciar Bajada en Coches de Madera</span>
            </button>
          )}
          {hud.nearbyLorePlaque && !activeLoreCard && (
            <button
              type="button"
              onClick={() => openLoreCard(hud.nearbyLorePlaque ?? null)}
              className="pointer-events-auto floating-glass px-3.5 py-1.5 rounded-full text-xs font-bold text-amber-200 border-amber-400/60 bg-slate-950/80 flex items-center gap-1.5 shadow-lg"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-300" />
              <span>Historia: {hud.nearbyLorePlaque.title}</span>
            </button>
          )}
          {hud.nearbyPrompt && !hud.timingGame?.active && (
            <button
              type="button"
              onClick={onInteract}
              className="pointer-events-auto game-btn game-btn-gold text-xs sm:text-sm px-4 py-1.5 shadow-xl"
            >
              {hud.nearbyPrompt}
            </button>
          )}
          {hud.isFreeRoam && hud.nearbyPed && !vehicle && (
            <>
              <button
                type="button"
                onClick={onGreetPed}
                className="pointer-events-auto game-btn game-btn-emerald text-xs px-3 py-1.5 shadow-xl flex items-center gap-1"
              >
                <Hand className="w-3.5 h-3.5" />
                <span>Saludar</span>
              </button>
              <button
                type="button"
                onClick={onProvokePed}
                className="pointer-events-auto game-btn game-btn-crimson text-xs px-3 py-1.5 shadow-xl flex items-center gap-1"
              >
                <Angry className="w-3.5 h-3.5" />
                <span>Cachondear</span>
              </button>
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
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button type="button" onClick={onInteract} className="game-btn game-btn-blue text-xs px-3 py-1.5">
              Voz / Usar
            </button>
            {!hud.isMemorial && (
              <>
                <button
                  type="button"
                  disabled={hud.walletPlatica < marchCost || hud.marchReadyRatio < 0.99}
                  onClick={() => onProtestAction(1)}
                  className="game-btn game-btn-emerald text-xs px-3 py-1.5"
                >
                  Marcha ${marchCost}
                </button>
                <button
                  type="button"
                  disabled={hud.walletPlatica < megaCost || hud.megaReadyRatio < 0.99}
                  onClick={() => onProtestAction(2)}
                  className="game-btn game-btn-crimson text-xs px-3 py-1.5"
                >
                  Cacerolazo ${megaCost}
                </button>
                <button
                  type="button"
                  disabled={hud.walletPlatica < healCost || hud.healReadyRatio < 0.99}
                  onClick={() => onProtestAction(3)}
                  className="game-btn game-btn-gold text-xs px-3 py-1.5"
                >
                  Encebollado ${healCost}
                </button>
              </>
            )}
          </div>
        )}
      </div>
      )}

      {/* TUTORIAL PREVIO OBLIGATORIO POR MINIJUEGO ARCADE */}
      {arcadeTutorialMode && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-md rounded-2xl border-2 border-amber-400/70 bg-slate-900 p-4 sm:p-5 shadow-2xl">
            <div className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
              Tutorial del Minijuego
            </div>
            <h3 className="font-headline uppercase text-2xl text-white mt-0.5">
              {arcadeTutorialMode === 'ecuavoley' ? 'Ecuavóley 3D · 3 vs 3 Oficial' : 'Coches de Madera · Calles de Quito'}
            </h3>
            {arcadeTutorialMode === 'ecuavoley' ? (
              <ul className="mt-3 space-y-1.5 text-xs text-slate-200 leading-snug">
                <li>• <strong>Equipo 3 vs 3:</strong> tú eres el Colocador; tu Servidor y Volador IA también reciben, te alzan y rematan.</li>
                <li>• <strong>Botón ALZAR (azul):</strong> da una asistencia alta a tu compañero para que ataque.</li>
                <li>• <strong>Botón COLOCAR (verde) / GANCHO (dorado):</strong> cruza la bola sobre la red alta (2,85 m).</li>
                <li>• <strong>Reglas oficiales:</strong> máximo <strong>3 toques</strong> por lado, bola fuera es falta, solo quien saca anota <strong>PUNTO</strong> (si gana el receptor es <strong>¡CAMBIO!</strong>). Gana quien llegue a <strong>12 puntos</strong>.</li>
              </ul>
            ) : (
              <ul className="mt-3 space-y-1.5 text-xs text-slate-200 leading-snug">
                <li>• <strong>Circuito urbano real:</strong> recorre las calles en S y L de Quito sin chocar contra las casas coloniales.</li>
                <li>• <strong>Botón TURBO (dorado):</strong> aceleración en rectas · <strong>FRENO (azul):</strong> derrapa en curvas cerradas.</li>
                <li>• <strong>Botón EMPUJE (rojo):</strong> choca lateralmente a los rivales; ellos también cometen errores y chocan entre sí o contra casas.</li>
                <li>• <strong>Meta:</strong> cruza los aros en orden por <strong>2 vueltas</strong> y sube al podio.</li>
              </ul>
            )}
            <button
              type="button"
              onClick={onDismissArcadeTutorial}
              className="mt-4 w-full game-btn game-btn-gold text-sm py-2.5 font-black uppercase tracking-wider"
            >
              ¡Entendido · Empezar!
            </button>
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
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-20 pointer-events-auto floating-glass px-4 py-1.5 rounded-full border-rose-400/70 bg-rose-950/80 flex items-center gap-3 text-xs font-bold text-white shadow-xl">
          <Flame className="w-3.5 h-3.5 text-amber-300" />
          <span className="text-amber-300 font-black">
            {hud.soapboxRace.position}.º / {hud.soapboxRace.totalRacers}
          </span>
          <span className="font-mono-num">
            CP {hud.soapboxRace.checkpointIdx + 1}/{hud.soapboxRace.totalCheckpoints}
          </span>
          <span className="font-mono-num text-cyan-300">{hud.soapboxRace.elapsedSec.toFixed(1)}s</span>
          {onCancelSoapboxRace && (
            <button
              type="button"
              onClick={onCancelSoapboxRace}
              className="w-5 h-5 rounded-full bg-white/15 hover:bg-red-500/60 flex items-center justify-center"
              aria-label="Cancelar bajada"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      )}

      {/* Active Street Race Timer & Checkpoint Pill */}
      {hud.activeRace && !hud.photoMode && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-20 pointer-events-auto floating-glass px-4 py-1.5 rounded-full border-amber-400/60 flex items-center gap-3 text-xs font-bold text-white shadow-xl">
          <Flag className="w-3.5 h-3.5 text-amber-300" />
          <span className="text-amber-300">{hud.activeRace.raceName}</span>
          <span className="font-mono-num">
            CP {hud.activeRace.checkpointIdx + 1}/{hud.activeRace.totalCheckpoints}
          </span>
          <span className="font-mono-num text-cyan-300">{hud.activeRace.elapsedSec.toFixed(1)}s</span>
          {onCancelStreetRace && (
            <button
              type="button"
              onClick={onCancelStreetRace}
              className="w-5 h-5 rounded-full bg-white/15 hover:bg-red-500/60 flex items-center justify-center"
              aria-label="Cancelar carrera"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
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
          <div className="relative z-10 pointer-events-auto floating-glass px-3 py-2 rounded-2xl border-white/25 flex flex-wrap items-center justify-center gap-2 text-xs text-white shadow-2xl">
            <button
              type="button"
              onClick={() => onAdjustPhotoCam?.(-0.35, 0, 0)}
              className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 flex items-center gap-1"
              aria-label="Girar cámara izquierda"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onAdjustPhotoCam?.(0.35, 0, 0)}
              className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 flex items-center gap-1"
              aria-label="Girar cámara derecha"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onAdjustPhotoCam?.(0, 0, -1.5)}
              className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20"
              aria-label="Acercar"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onAdjustPhotoCam?.(0, 0, 1.5)}
              className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20"
              aria-label="Alejar"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            {(['none', 'andino', 'neon', 'retro'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setPhotoFilter(f)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase ${
                  photoFilter === f ? 'bg-sky-500 text-slate-950' : 'bg-white/10 text-white/80 hover:bg-white/20'
                }`}
              >
                {f === 'none' ? 'Natural' : f === 'andino' ? 'Andino' : f === 'neon' ? 'Neón' : '90s'}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                onCapturePhotoPro?.(photoFilterCss);
                onPhotoTaken?.();
              }}
              className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Guardar PNG</span>
            </button>
            <button
              type="button"
              onClick={() => onTogglePhotoPro?.()}
              className="px-2.5 py-1 rounded-lg bg-red-500/80 hover:bg-red-500 text-white font-bold flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Salir</span>
            </button>
          </div>
        </div>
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
              openPhotoMode();
              onPhotoTaken?.();
            }}
          />
        </div>
      )}

      {/* 3 Programmers synchronized "PRÓXIMAMENTE" reveal overlay */}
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

      {/* Clean Historical & Cultural Fact Modal (uncluttered, 1 tap to read & close) */}
      {activeLoreCard && (
        <div
          ref={loreCardRef}
          className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
          onClick={() => setActiveLoreCard(null)}
          role="dialog"
          aria-label={activeLoreCard.title}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-slate-950/95 border border-amber-400/50 p-4 text-white shadow-2xl space-y-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-amber-300 flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{activeLoreCard.subtitle}</span>
                </div>
                <h3 className="text-base font-black text-white mt-0.5">{activeLoreCard.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveLoreCard(null)}
                className="p-1 rounded-full bg-white/10 hover:bg-white/20"
                aria-label="Cerrar dato histórico"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-200">{activeLoreCard.fact}</p>
            <button
              type="button"
              onClick={() => setActiveLoreCard(null)}
              className="w-full py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black"
            >
              Entendido
            </button>
          </div>
        </div>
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
