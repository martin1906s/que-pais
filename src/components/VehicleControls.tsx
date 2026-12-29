import { useEffect, useRef } from 'react';
import { BellRing, Footprints, Gauge, Hand, Megaphone, Radio, Zap } from 'lucide-react';
import type { EcuadorVehicleKind } from '../game/engine/openWorldTraffic';
import type { VehicleGear } from '../game/types';

const GEARS: readonly VehicleGear[] = ['R', 1, 2, 3, 4];

interface VehicleControlsProps {
  vehicle: 'bike' | 'kart' | EcuadorVehicleKind;
  touch: boolean;
  gear?: VehicleGear;
  radioLabel?: string;
  onInput: (kind: 'gas' | 'brake', held: boolean) => void;
  onSetGear?: (gear: VehicleGear) => void;
  onHorn: () => void;
  onNextRadio?: () => void;
  onExit: () => void;
}

/**
 * Realistic driving cockpit controls:
 * - Cars/Taxi/Bus/4x4/Kart: vertical Gas pedal, Brake/Drift pedal, Turbo boost, Horn, Radio, Exit
 * - Bike/Moto: Pedal/Throttle, Brake, Bell/Horn, Exit
 * - Helicopter: Ascend/Throttle, Descend, Exit (Poncho-Ala)
 */
export function VehicleControls({ vehicle, touch, gear = 2, radioLabel, onInput, onSetGear, onHorn, onNextRadio, onExit }: VehicleControlsProps) {
  const activePointersRef = useRef<Record<'gas' | 'brake', Set<number>>>({
    gas: new Set(),
    brake: new Set(),
  });

  useEffect(() => {
    const pointers = activePointersRef.current;
    return () => {
      pointers.gas.clear();
      pointers.brake.clear();
      onInput('gas', false);
      onInput('brake', false);
    };
  }, [onInput]);

  const release = (kind: 'gas' | 'brake', pointerId: number) => {
    const set = activePointersRef.current[kind];
    if (!set.delete(pointerId)) return;
    if (set.size === 0) onInput(kind, false);
  };

  const hold = (kind: 'gas' | 'brake') => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      const set = activePointersRef.current[kind];
      const wasEmpty = set.size === 0;
      set.add(e.pointerId);
      if (wasEmpty) onInput(kind, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => release(kind, e.pointerId),
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => release(kind, e.pointerId),
    onLostPointerCapture: (e: React.PointerEvent<HTMLButtonElement>) => release(kind, e.pointerId),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const bike = vehicle === 'bike';
  const heli = vehicle === 'helicopter';
  const gasLabel = heli ? 'Subir' : bike ? 'Pedalear' : 'Acelerar';
  const brakeLabel = heli ? 'Bajar' : bike ? 'Freno' : 'Freno';
  const hornLabel = bike ? 'Timbre' : 'Bocina';
  const HornIcon = bike ? BellRing : Megaphone;

  const gearButtonClass = (g: VehicleGear, active: boolean) =>
    active
      ? g === 'R'
        ? 'bg-rose-500 text-white border-rose-200 shadow-md'
        : g === 4
          ? 'bg-amber-400 text-slate-950 border-amber-100 shadow-md'
          : 'bg-sky-400 text-slate-950 border-sky-100 shadow-md'
      : 'bg-slate-950/75 text-white/80 hover:bg-slate-800 border-white/15';

  if (!touch) {
    return (
      <div className="pointer-events-auto flex items-center gap-1.5 flex-wrap justify-center">
        {onSetGear && (
          <div
            className="flex items-center gap-1 px-1.5 py-1 rounded-xl bg-slate-950/80 border border-white/20 shadow-lg"
            role="group"
            aria-label="Selector de marchas (Q/E)"
            title="Cambiar marcha (Q / E)"
          >
            <Gauge className="w-3.5 h-3.5 text-amber-300 ml-0.5 mr-0.5" />
            {GEARS.map((g) => (
              <button
                key={String(g)}
                type="button"
                onClick={() => onSetGear(g)}
                className={`w-7 h-6 rounded-lg border text-[11px] font-mono-num font-black transition active:scale-95 ${gearButtonClass(g, gear === g)}`}
                aria-pressed={gear === g}
                aria-label={g === 'R' ? 'Reversa' : `Marcha ${g}`}
              >
                {g}
              </button>
            ))}
          </div>
        )}
        <button type="button" {...hold('gas')} className="game-btn game-btn-gold text-xs px-3 py-1.5 flex items-center gap-1">
          <Gauge className="w-3.5 h-3.5" />
          <span>{gasLabel} / Turbo (Shift)</span>
        </button>
        <button type="button" {...hold('brake')} className="game-btn game-btn-blue text-xs px-3 py-1.5 flex items-center gap-1">
          <Hand className="w-3.5 h-3.5" />
          <span>{brakeLabel} (Espacio)</span>
        </button>
        <button type="button" onClick={onHorn} className="game-btn game-btn-emerald text-xs px-3 py-1.5 flex items-center gap-1">
          <HornIcon className="w-3.5 h-3.5" />
          <span>{hornLabel} (H)</span>
        </button>
        {onNextRadio && (
          <button type="button" onClick={onNextRadio} className="game-btn game-btn-blue text-xs px-3 py-1.5 flex items-center gap-1">
            <Radio className="w-3.5 h-3.5" />
            <span>{radioLabel ?? 'Radio'} (R)</span>
          </button>
        )}
        <button type="button" onClick={onExit} className="game-btn game-btn-crimson text-xs px-3 py-1.5 flex items-center gap-1">
          <Footprints className="w-3.5 h-3.5" />
          <span>Bajarse (F)</span>
        </button>
      </div>
    );
  }

  return (
    <div className="pointer-events-auto flex flex-col items-end gap-1.5">
      {onSetGear && (
        <div
          className="flex items-center gap-1 px-1.5 py-1 rounded-xl bg-slate-950/80 border border-white/25 shadow-xl"
          role="group"
          aria-label="Selector de marchas"
        >
          <Gauge className="w-3.5 h-3.5 text-amber-300 mx-0.5" />
          {GEARS.map((g) => (
            <button
              key={String(g)}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onSetGear(g);
              }}
              className={`w-10 h-8 rounded-lg border text-xs font-mono-num font-black transition active:scale-95 ${gearButtonClass(g, gear === g)}`}
              aria-pressed={gear === g}
              aria-label={g === 'R' ? 'Reversa' : `Marcha ${g}`}
            >
              {g}
            </button>
          ))}
        </div>
      )}
      <div className="relative w-64 h-40">
      {/* Exit vehicle */}
      <button
        type="button"
        onClick={onExit}
        className="touch-btn absolute left-0 top-1 w-12 h-12 border-rose-300/80 text-rose-100"
        aria-label="Bajarse"
      >
        <Footprints className="w-4 h-4" />
        <span className="text-[7px] font-black uppercase leading-none mt-0.5">Salir</span>
      </button>

      {/* Horn / Bell */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onHorn();
        }}
        className="touch-btn absolute left-[58px] top-1 w-12 h-12 border-emerald-300/80 text-emerald-200"
        aria-label={hornLabel}
      >
        <HornIcon className="w-4 h-4" />
        <span className="text-[7px] font-black uppercase leading-none mt-0.5">{hornLabel}</span>
      </button>

      {/* Turbo NOS button */}
      <button
        type="button"
        {...hold('gas')}
        className="touch-btn absolute left-[116px] top-1 w-12 h-12 bg-gradient-to-br from-orange-500 to-amber-400 border-amber-100 text-slate-950"
        aria-label="Turbo"
      >
        <Zap className="w-5 h-5 fill-current" />
        <span className="text-[7px] font-black uppercase leading-none">Turbo</span>
      </button>

      {/* Radio switch */}
      {onNextRadio && (
        <button
          type="button"
          onClick={onNextRadio}
          className="touch-btn absolute right-0 top-1 w-12 h-12 border-sky-300/80 text-sky-200"
          aria-label="Radio"
        >
          <Radio className="w-4 h-4" />
          <span className="text-[7px] font-black uppercase leading-none mt-0.5">FM</span>
        </button>
      )}

      {/* Realistic Brake Pedal (metallic wide horizontal pad) */}
      <button
        type="button"
        {...hold('brake')}
        className="absolute left-4 bottom-1 w-24 h-16 rounded-xl bg-gradient-to-b from-slate-700 via-slate-800 to-slate-950 border-2 border-rose-400/80 shadow-xl flex flex-col items-center justify-center gap-0.5 active:scale-95 active:brightness-125 text-rose-200"
        aria-label={brakeLabel}
      >
        <div className="w-16 h-1 rounded-full bg-white/25" />
        <span className="text-[10px] font-black uppercase tracking-wider">{brakeLabel}</span>
        <div className="w-16 h-1 rounded-full bg-white/25" />
      </button>

      {/* Realistic Gas / Accelerator Pedal (tall vertical aluminum pedal) */}
      <button
        type="button"
        {...hold('gas')}
        className="absolute right-1 bottom-1 w-20 h-24 rounded-xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 border-2 border-amber-100 shadow-2xl flex flex-col items-center justify-center gap-1 active:scale-95 active:brightness-110 text-slate-950"
        aria-label={gasLabel}
      >
        <div className="w-12 h-1 rounded-full bg-slate-950/35" />
        <Gauge className="w-6 h-6" />
        <span className="text-[10px] font-black uppercase tracking-wider leading-none">{gasLabel}</span>
        <div className="w-12 h-1 rounded-full bg-slate-950/35" />
      </button>
      </div>
    </div>
  );
}
