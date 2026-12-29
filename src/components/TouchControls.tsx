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
        className={`pointer-events-auto relative shrink-0 w-28 h-28 sm:w-32 sm:h-32 rounded-full border-2 flex items-center justify-center touch-none ${
          active
            ? 'bg-slate-900/55 border-amber-400/80'
            : 'bg-slate-900/35 border-white/25'
        }`}
        aria-label="Joystick de movimiento"
      >
        {showTutorial && (
          <span className="absolute -top-9 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[12px] font-black whitespace-nowrap animate-bounce shadow-lg">
            Muévete aquí
          </span>
        )}
        {/* Dynamic Steering Wheel (Cars/Heli/Boat), Handlebar (Bike/Moto), or Walk Joystick */}
        {isDrivingVehicle ? (
          <div
            className={`w-24 h-24 sm:w-28 sm:h-28 rounded-full flex items-center justify-center pointer-events-none ${
              active ? '' : 'transition-transform duration-150 ease-out'
            }`}
            style={{ transform: `rotate(${wheelDeg}deg)` }}
          >
            {hud.freeRoamVehicle === 'bike' || hud.freeRoamVehicle === 'moto' ? (
              <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-lg" aria-hidden="true">
                <path d="M10 48 Q30 34 50 42 Q70 34 90 48" fill="none" stroke="#e2e8f0" strokeWidth="9" strokeLinecap="round" />
                <line x1="10" y1="48" x2="24" y2="41" stroke="#facc15" strokeWidth="11" strokeLinecap="round" />
                <line x1="90" y1="48" x2="76" y2="41" stroke="#facc15" strokeWidth="11" strokeLinecap="round" />
                <circle cx="50" cy="44" r="9" fill="#0f172a" stroke="#facc15" strokeWidth="3" />
              </svg>
            ) : (
              <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-lg" aria-hidden="true">
                <circle cx="50" cy="50" r="42" fill="none" stroke="#1e293b" strokeWidth="12" />
                <circle cx="50" cy="50" r="42" fill="none" stroke={active ? '#facc15' : '#f8fafc'} strokeWidth="2.5" strokeDasharray="10 6" opacity={active ? '0.85' : '0.45'} />
                <rect x="45" y="4" width="10" height="12" rx="3" fill="#facc15" />
                <line x1="14" y1="52" x2="86" y2="52" stroke="#334155" strokeWidth="8" strokeLinecap="round" />
                <line x1="50" y1="52" x2="50" y2="88" stroke="#334155" strokeWidth="8" strokeLinecap="round" />
                <circle cx="50" cy="52" r="13" fill="#0f172a" stroke="#facc15" strokeWidth="3" />
              </svg>
            )}
          </div>
        ) : (
          <div
            className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full shadow-lg border-2 ${
              active
                ? 'bg-amber-400 border-amber-100'
                : 'bg-white/80 border-white transition-transform duration-150 ease-out'
            }`}
            style={{
              transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
            }}
          />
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
          <div className="pointer-events-auto relative w-60 h-36">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onJump();
              }}
              className="touch-btn absolute left-4 top-0 w-14 h-14 border-white/60 text-white"
              aria-label="Saltar"
            >
              <ArrowUp className="w-5 h-5" />
              <span className="text-[8px] font-black uppercase leading-none">SALTAR</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onEcuavoleyAssist?.();
              }}
              className="touch-btn absolute left-0 bottom-1 w-[60px] h-[60px] bg-sky-600/90 border-sky-200 text-white"
              aria-label="Alzar pase a compañero"
            >
              <Hand className="w-6 h-6" />
              <span className="text-[9px] font-black uppercase leading-none mt-0.5">ALZAR</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onEcuavoleyAttack?.(false);
              }}
              className="touch-btn absolute left-[84px] bottom-1 w-16 h-16 bg-emerald-500/90 border-emerald-100 text-slate-950"
              aria-label="Colocar bola"
            >
              <Sparkles className="w-5 h-5" />
              <span className="text-[9px] font-black uppercase leading-none mt-0.5">COLOCAR</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onEcuavoleyAttack?.(true);
              }}
              className="touch-btn absolute right-0 bottom-3 w-[76px] h-[76px] border-[3px] bg-amber-400/95 border-amber-100 text-slate-950"
              aria-label="Gancho potente"
            >
              <Zap className="w-7 h-7" />
              <span className="text-[10px] font-black uppercase leading-none mt-0.5">GANCHO</span>
            </button>
          </div>
        ) : isKart ? (
          /* BOTONES DEDICADOS DE COCHES DE MADERA: FRENO/DERRAPE, EMPUJE, TURBO */
          <div className="pointer-events-auto relative w-48 h-32">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onKartAction?.('brake');
              }}
              className="touch-btn absolute left-0 bottom-2 w-16 h-16 bg-sky-600/90 border-sky-200 text-white"
              aria-label="Freno y derrape"
            >
              <Hand className="w-6 h-6" />
              <span className="text-[9px] font-black uppercase leading-none mt-0.5">FRENO</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onKartAction?.('shove');
              }}
              className="touch-btn absolute left-14 top-0 w-16 h-16 bg-rose-600/90 border-rose-200 text-white"
              aria-label="Empujar coche rival"
            >
              <Flame className="w-6 h-6" />
              <span className="text-[9px] font-black uppercase leading-none mt-0.5">EMPUJE</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onKartAction?.('turbo');
              }}
              className="touch-btn absolute right-0 bottom-1 w-20 h-20 border-[3px] bg-amber-400/95 border-amber-100 text-slate-950"
              aria-label="Turbo de bajada"
            >
              <Zap className="w-8 h-8" />
              <span className="text-[10px] font-black uppercase leading-none mt-0.5">TURBO</span>
            </button>
          </div>
        ) : (
        <>
        {!hud.isMemorial && hud.missionMode !== 'partido_gol_2001' && !isRace && !hud.isFreeRoam && (
          <div className="pointer-events-auto flex items-center gap-1.5 pr-1">
            {ultReady && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onUltimate();
                }}
                className="touch-btn w-12 h-12 bg-amber-400/95 border-white text-slate-950 animate-pulse shadow-[0_0_20px_rgba(250,204,21,0.9)]"
                aria-label="Furia Tricolor"
              >
                <Sparkles className="w-5 h-5" />
                <span className="text-[8px] font-black leading-none">ULTI</span>
              </button>
            )}
            <button
              type="button"
              disabled={!canMarch}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (canMarch) onProtestAction(1);
              }}
              className={`touch-btn w-11 h-11 ${
                canMarch ? 'border-emerald-400 text-emerald-300' : 'opacity-40'
              }`}
              aria-label="Marcha"
            >
              <Users className="w-4 h-4" />
              <span className="text-[11px] font-mono-num font-bold leading-none mt-0.5">
                {marchCost}
              </span>
            </button>

            <button
              type="button"
              disabled={!canMega}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (canMega) onProtestAction(2);
              }}
              className={`touch-btn w-11 h-11 ${
                canMega ? 'border-rose-400 text-rose-300' : 'opacity-40'
              }`}
              aria-label="Cacerolazo"
            >
              <Flame className="w-4 h-4" />
              <span className="text-[11px] font-mono-num font-bold leading-none mt-0.5">
                {megaCost}
              </span>
            </button>

            <button
              type="button"
              disabled={!canHeal}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (canHeal) onProtestAction(3);
              }}
              className={`touch-btn w-11 h-11 ${
                canHeal ? 'border-amber-400 text-amber-300' : 'opacity-40'
              }`}
              aria-label="Encebollado"
            >
              <Utensils className="w-4 h-4" />
              <span className="text-[11px] font-mono-num font-bold leading-none mt-0.5">
                {healCost}
              </span>
            </button>
          </div>
        )}

        {/* Primary Action Cluster: Pique, Saltar, ACCIÓN */}
        <div className="pointer-events-auto relative w-44 h-28 sm:w-48 sm:h-32">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onDash();
            }}
            className={`touch-btn absolute left-0 bottom-2 w-14 h-14 ${
              hud.dashReadyRatio >= 0.99 ? 'border-sky-400 text-sky-300' : 'opacity-45'
            }`}
            aria-label="Pique"
          >
            <Zap className="w-6 h-6" />
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onJump();
            }}
            className="touch-btn absolute left-11 top-0 w-14 h-14 border-white/50 text-white"
            aria-label="Saltar"
          >
            <ArrowUp className="w-6 h-6" />
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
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
            className={`touch-btn absolute right-0 bottom-1 w-20 h-20 border-[3px] ${
              isSoccerKick
                ? 'bg-emerald-500/90 border-emerald-100 text-slate-950 scale-105'
                : hasPrompt
                  ? 'bg-amber-400/90 border-amber-100 text-slate-950 scale-105'
                  : 'bg-blue-600/85 border-blue-200 text-white'
            }`}
            aria-label="Acción"
          >
            {showTutorial && (
              <span className="absolute -top-9 right-0 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[12px] font-black whitespace-nowrap animate-bounce shadow-lg">
                Acción / Usar
              </span>
            )}
            {hasPrompt ? <Hand className="w-8 h-8" /> : <Megaphone className="w-8 h-8" />}
            <span className="text-[12px] font-black tracking-wider uppercase leading-none mt-0.5">
              {hud.timingGame?.active
                ? '¡YA!'
                : isSoccerKick
                  ? 'GOL'
                : isRace
                  ? 'RITMO'
                  : hasPrompt
                    ? 'USAR'
                    : 'VOZ'}
            </span>
          </button>
        </div>
        </>
        )}
      </div>
    </div>
  );
}
