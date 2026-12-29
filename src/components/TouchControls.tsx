import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Flame,
  Hand,
  Megaphone,
  Sparkles,
  Users,
  Utensils,
  Zap,
} from 'lucide-react';
import { uiTick } from './ui';
import { CompassBase, SunKnob, SteeringArt, HandlebarArt } from './touchArt';
import { TouchButton } from './ui/TouchButton';
import type { HudSnapshot, VehicleGear } from '../game/types';
import { VehicleControls } from './VehicleControls';

interface TouchControlsProps {
  hud: HudSnapshot;
  showTutorial?: boolean;
  onDismissTutorial?: () => void;
  marchCost: number;
  megaCost: number;
  healCost: number;
  onJoystick: (x: number, y: number) => void;
  onJump: () => void;
  onDash: () => void;
  onInteractHeld: (held: boolean) => void;
  onUltimate: () => void;
  onProtestAction: (slot: 1 | 2 | 3) => void;
  onEcuavoleyAssist?: () => void;
  onEcuavoleyAttack?: (isSpike: boolean) => void;
  onKartAction?: (kind: 'turbo' | 'brake' | 'shove') => void;
  onVehicleInput: (kind: 'gas' | 'brake', held: boolean) => void;
  onSetVehicleGear?: (gear: VehicleGear) => void;
  onVehicleHorn: () => void;
  onNextRadio?: () => void;
  onExitVehicle: () => void;
}

const MAX_RADIUS = 44;
const DEAD_ZONE = 0.12;

export function TouchControls({
  hud,
  showTutorial,
  onDismissTutorial,
  marchCost,
  megaCost,
  healCost,
  onJoystick,
  onJump,
  onDash,
  onInteractHeld,
  onUltimate,
  onProtestAction,
  onEcuavoleyAssist,
  onEcuavoleyAttack,
  onKartAction,
  onVehicleInput,
  onSetVehicleGear,
  onVehicleHorn,
  onNextRadio,
  onExitVehicle,
}: TouchControlsProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const lastWheelAngleRef = useRef<number | null>(null);
  const lastWheelXRef = useRef<number | null>(null);
  const wheelDegRef = useRef(0);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [wheelDeg, setWheelDeg] = useState(0);
  const [active, setActive] = useState(false);

  const isDrivingVehicle = Boolean(hud.isFreeRoam && hud.freeRoamVehicle && hud.freeRoamVehicle !== 'foot');
  const MAX_WHEEL_DEG = 135;

  useEffect(() => {
    if (!showTutorial || !onDismissTutorial) return;
    const t = window.setTimeout(onDismissTutorial, 5500);
    return () => window.clearTimeout(t);
  }, [showTutorial, onDismissTutorial]);

  // CRITICAL: Always reset joystick & interact when unmounting (dialogue/pause/era change)
  useEffect(() => {
    return () => {
      onJoystick(0, 0);
      onInteractHeld(false);
    };
  }, [onJoystick, onInteractHeld]);

  const updateStick = (clientX: number, clientY: number, isDown = false) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;

    if (isDrivingVehicle) {
      // True dual-mode touch steering wheel:
      // 1) Rotating finger around the rim turns the wheel by real angular delta (Δθ)
      // 2) Sliding finger left/right near the center also turns smoothly with zero dead-angle collapse
      const dist = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      let nextDeg = wheelDegRef.current;
      if (isDown) {
        // Initial touch: gentle immediate nudge if tapping left/right edge, then track continuous rotation
        nextDeg = Math.max(-MAX_WHEEL_DEG, Math.min(MAX_WHEEL_DEG, (dx / (rect.width * 0.48)) * 55));
      } else if (dist >= 16 && lastWheelAngleRef.current !== null) {
        let delta = angle - lastWheelAngleRef.current;
        if (delta > Math.PI) delta -= Math.PI * 2;
        if (delta < -Math.PI) delta += Math.PI * 2;
        // 1.35x wheel ratio feels crisp for one-thumb mobile driving
        nextDeg = Math.max(-MAX_WHEEL_DEG, Math.min(MAX_WHEEL_DEG, nextDeg + (delta * 180) / Math.PI * 1.35));
      } else if (lastWheelXRef.current !== null) {
        const moveDx = clientX - lastWheelXRef.current;
        nextDeg = Math.max(-MAX_WHEEL_DEG, Math.min(MAX_WHEEL_DEG, nextDeg + moveDx * 2.2));
      }
      lastWheelAngleRef.current = angle;
      lastWheelXRef.current = clientX;
      wheelDegRef.current = nextDeg;
      setWheelDeg(nextDeg);
      const rawSteer = nextDeg / MAX_WHEEL_DEG; // -1 (left) .. +1 (right)
      const absSteer = Math.abs(rawSteer);
      const steer = absSteer < 0.04 ? 0 : Math.sign(rawSteer) * Math.pow((absSteer - 0.04) / 0.96, 1.15);
      onJoystick(steer, 0);
      return;
    }

    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, MAX_RADIUS);
    const ux = dist > 0 ? dx / dist : 0;
    const uy = dist > 0 ? dy / dist : 0;
    setKnob({ x: ux * clamped, y: uy * clamped });
    const t = Math.max(0, (clamped / MAX_RADIUS - DEAD_ZONE) / (1 - DEAD_ZONE));
    const strength = t * (0.6 + 0.4 * t);
    onJoystick(ux * strength, uy * strength);
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    lastWheelAngleRef.current = null;
    lastWheelXRef.current = null;
    wheelDegRef.current = 0;
    setActive(false);
    setKnob({ x: 0, y: 0 });
    setWheelDeg(0);
    onJoystick(0, 0);
  };

  const hasPrompt = Boolean(hud.nearbyPrompt || hud.timingGame?.active);
  const isSoccerKick = hud.nearBall && hud.missionMode === 'partido_gol_2001';
  const isEcuavoley = hud.missionMode === 'ecuavoley_arcade';
  const isKart = hud.missionMode === 'coches_madera';
  const isRace = hud.missionMode === 'marcha_olimpica' || hud.missionMode === 'ciclismo_cumbre' || isKart;
  const canMarch = hud.walletPlatica >= marchCost && hud.marchReadyRatio >= 0.99;
  const canMega = hud.walletPlatica >= megaCost && hud.megaReadyRatio >= 0.99;
  const canHeal = hud.walletPlatica >= healCost && hud.healReadyRatio >= 0.99;
  const ultReady = hud.ultimateRatio >= 0.99 && !hud.isMemorial;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between safe-hud pb-3 sm:pb-5">
      {/* LEFT: Floating Analog Joystick */}
      <div
        ref={baseRef}
        onPointerDown={(e) => {
          if (pointerIdRef.current !== null) return;
          e.preventDefault();
          onDismissTutorial?.();
          pointerIdRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          setActive(true);
          updateStick(e.clientX, e.clientY, true);
        }}
        onPointerMove={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          e.preventDefault();
          updateStick(e.clientX, e.clientY, false);
        }}
        onPointerUp={(e) => {
          if (pointerIdRef.current === e.pointerId) resetStick();
        }}
        onPointerCancel={(e) => {
          if (pointerIdRef.current === e.pointerId) resetStick();
        }}
        onLostPointerCapture={(e) => {
          if (pointerIdRef.current === e.pointerId) resetStick();
        }}
        onContextMenu={(e) => e.preventDefault()}
        className={`pointer-events-auto relative shrink-0 w-32 h-32 rounded-full flex items-center justify-center touch-none ${
          active ? 'joy is-active' : 'joy'
        }`}
        aria-label="Joystick de movimiento"
      >
        {showTutorial && (
          <span className="absolute -top-9 left-1/2 -translate-x-1/2 sticker px-2.5 py-0.5 text-[13px] font-headline uppercase tracking-wide whitespace-nowrap animate-bounce">
            Muévete aquí
          </span>
        )}
        {/* Volante o manubrio al manejar; brújula de la Mitad del Mundo a pie */}
        {isDrivingVehicle ? (
          <div
            className={`w-[118px] h-[118px] flex items-center justify-center pointer-events-none ${
              active ? '' : 'transition-transform duration-150 ease-out'
            }`}
            style={{ transform: `rotate(${wheelDeg}deg)` }}
          >
            {hud.freeRoamVehicle === 'bike' || hud.freeRoamVehicle === 'moto' ? <HandlebarArt /> : <SteeringArt />}
          </div>
        ) : (
          <>
            <CompassBase />
            <div
              className={`relative w-[60px] h-[60px] pointer-events-none ${active ? '' : 'transition-transform duration-150 ease-out'}`}
              style={{ transform: `translate3d(${knob.x}px, ${knob.y}px, 0)` }}
            >
              <SunKnob />
            </div>
          </>
        )}
      </div>

      {/* RIGHT: Minigame-Specific Custom Controls OR Standard Action Arc */}
      <div className="pointer-events-none flex flex-col items-end gap-2">
        {hud.isFreeRoam && hud.freeRoamVehicle && hud.freeRoamVehicle !== 'foot' ? (
          <VehicleControls
            vehicle={hud.freeRoamVehicle}
            touch
            gear={hud.vehicleGear}
            radioLabel={hud.radio?.freq}
            onInput={onVehicleInput}
            onSetGear={onSetVehicleGear}
            onHorn={onVehicleHorn}
            onNextRadio={onNextRadio}
            onExit={onExitVehicle}
          />
        ) : isEcuavoley ? (
          /* BOTONES DEDICADOS DE ECUAVÓLEY 3v3: arco ergonómico sin solapamientos */
          <div className="pointer-events-auto relative w-64 h-40">
            <TouchButton icon={ArrowUp} caption="Saltar" tone="paper" size={60} className="!absolute left-4 top-0" aria-label="Saltar" onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                uiTick();
                onJump();
              }} />
            <TouchButton icon={Hand} caption="Alzar" tone="blue" size={64} className="!absolute left-0 bottom-0" aria-label="Alzar pase a compañero" onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                uiTick();
                onEcuavoleyAssist?.();
              }} />
            <TouchButton icon={Sparkles} caption="Colocar" tone="green" size={70} className="!absolute left-[82px] bottom-0" aria-label="Colocar bola" onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                uiTick();
                onEcuavoleyAttack?.(false);
              }} />
            <TouchButton icon={Zap} caption="Gancho" tone="yellow" size={88} className="!absolute right-0 bottom-3" aria-label="Gancho potente" onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                uiTick();
                onEcuavoleyAttack?.(true);
              }} />
          </div>
        ) : isKart ? (
          /* BOTONES DEDICADOS DE COCHES DE MADERA: FRENO/DERRAPE, EMPUJE, TURBO */
          <div className="pointer-events-auto relative w-56 h-36">
            <TouchButton icon={Hand} caption="Freno" tone="blue" size={68} className="!absolute left-0 bottom-0" aria-label="Freno y derrape" onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                uiTick();
                onKartAction?.('brake');
              }} />
            <TouchButton icon={Flame} caption="Empuje" tone="red" size={68} className="!absolute left-[60px] top-0" aria-label="Empujar coche rival" onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                uiTick();
                onKartAction?.('shove');
              }} />
            <TouchButton icon={Zap} caption="Turbo" tone="yellow" size={90} className="!absolute right-0 bottom-0" aria-label="Turbo de bajada" onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                uiTick();
                onKartAction?.('turbo');
              }} />
          </div>
        ) : (
        <>
        {!hud.isMemorial && hud.missionMode !== 'partido_gol_2001' && !isRace && !hud.isFreeRoam && (
          <div className="pointer-events-auto flex items-center gap-2 pr-1">
            {ultReady && (
              <TouchButton icon={Sparkles} caption="Furia" tone="yellow" size={56} pulse aria-label="Furia Tricolor" onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                uiTick();
                onUltimate();
              }} />
            )}
            <TouchButton
              icon={Users}
              caption={<span className="font-mono-num">${marchCost}</span>}
              tone="green"
              size={52}
              ready={canMarch ? 1 : Math.min(0.98, hud.marchReadyRatio)}
              disabled={!canMarch}
              aria-label="Marcha"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!canMarch) return;
                uiTick();
                onProtestAction(1);
              }}
            />
            <TouchButton
              icon={Flame}
              caption={<span className="font-mono-num">${megaCost}</span>}
              tone="red"
              size={52}
              ready={canMega ? 1 : Math.min(0.98, hud.megaReadyRatio)}
              disabled={!canMega}
              aria-label="Cacerolazo"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!canMega) return;
                uiTick();
                onProtestAction(2);
              }}
            />
            <TouchButton
              icon={Utensils}
              caption={<span className="font-mono-num">${healCost}</span>}
              tone="orange"
              size={52}
              ready={canHeal ? 1 : Math.min(0.98, hud.healReadyRatio)}
              disabled={!canHeal}
              aria-label="Encebollado"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!canHeal) return;
                uiTick();
                onProtestAction(3);
              }}
            />
          </div>
        )}

        {/* Acciones principales: Pique, Saltar y la grande de Acción */}
        <div className="pointer-events-auto relative w-52 h-36">
          <TouchButton
            icon={Zap}
            caption="Pique"
            tone="orange"
            size={62}
            ready={hud.dashReadyRatio}
            className="!absolute left-0 bottom-0"
            aria-label="Pique"
            onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                uiTick();
                onDash();
              }}
          />
          <TouchButton
            icon={ArrowUp}
            caption="Saltar"
            tone="paper"
            size={62}
            className="!absolute left-[52px] top-0"
            aria-label="Saltar"
            onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                uiTick();
                onJump();
              }}
          />
          <TouchButton
            icon={hasPrompt ? Hand : Megaphone}
            caption={hud.timingGame?.active ? '¡YA!' : isSoccerKick ? 'GOL' : isRace ? 'Ritmo' : hasPrompt ? 'Usar' : 'Voz'}
            tone={isSoccerKick ? 'green' : hasPrompt ? 'yellow' : 'blue'}
            size={94}
            pulse={isSoccerKick || hasPrompt}
            className="!absolute right-0 bottom-0"
            aria-label="Acción"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              uiTick();
              onDismissTutorial?.();
              e.currentTarget.setPointerCapture(e.pointerId);
              onInteractHeld(true);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              onInteractHeld(false);
            }}
            onPointerCancel={() => onInteractHeld(false)}
            onLostPointerCapture={() => onInteractHeld(false)}
          >
            {showTutorial && (
              <span className="absolute -top-9 right-0 sticker px-2.5 py-0.5 text-[13px] font-headline uppercase tracking-wide whitespace-nowrap animate-bounce">
                Acción / Usar
              </span>
            )}
          </TouchButton>
        </div>
        </>
        )}
      </div>
    </div>
  );
}
