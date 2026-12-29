import { useEffect, useRef } from 'react';
import { BellRing, Footprints, Gauge, Hand, Megaphone, Radio, Zap } from 'lucide-react';
import type { EcuadorVehicleKind } from '../game/engine/openWorldTraffic';
import type { VehicleGear } from '../game/types';
import { Button } from './ui';
import type { CSSProperties } from 'react';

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

  const gearAccent = (g: VehicleGear) => (g === 'R' ? 'var(--ec-red)' : g === 4 ? 'var(--ec-yellow)' : '#38bdf8');
  const gearStyle = (g: VehicleGear) => ({ '--gear-accent': gearAccent(g) }) as CSSProperties;

  if (!touch) {
    return (
      <div className="pointer-events-auto flex items-center gap-1.5 flex-wrap justify-center">
        {onSetGear && (
          <div
            className="gearbox"
            role="group"
            aria-label="Selector de marchas (Q/E)"
            title="Cambiar marcha (Q / E)"
          >
            <Gauge className="w-4 h-4 text-[var(--ec-yellow)] mx-1" aria-hidden="true" />
            {GEARS.map((g) => (
              <button
                key={String(g)}
                type="button"
                onClick={() => onSetGear(g)}
                className={`gearbox-btn w-9 h-9 ${gear === g ? 'is-on' : ''}`}
                style={gearStyle(g)}
                aria-pressed={gear === g}
                aria-label={g === 'R' ? 'Reversa' : `Marcha ${g}`}
              >
                {g}
              </button>
            ))}
          </div>
        )}
        <Button variant="primary" size="sm" icon={Gauge} {...hold('gas')}>
          {gasLabel} / Turbo <kbd className="font-mono-num text-[12px] opacity-70">Shift</kbd>
        </Button>
        <Button variant="dark" size="sm" icon={Hand} {...hold('brake')}>
          {brakeLabel} <kbd className="font-mono-num text-[12px] opacity-70">Espacio</kbd>
        </Button>
        <Button variant="success" size="sm" icon={HornIcon} onClick={onHorn}>
          {hornLabel} <kbd className="font-mono-num text-[12px] opacity-70">H</kbd>
        </Button>
        {onNextRadio && (
          <Button variant="info" size="sm" icon={Radio} onClick={onNextRadio}>
            {radioLabel ?? 'Radio'} <kbd className="font-mono-num text-[12px] opacity-70">R</kbd>
          </Button>
        )}
        <Button variant="danger" size="sm" icon={Footprints} onClick={onExit}>
          Bajarse <kbd className="font-mono-num text-[12px] opacity-70">F</kbd>
        </Button>
      </div>
    );
  }

  return (
    <div className="pointer-events-auto flex flex-col items-end gap-1.5">
      {onSetGear && (
        <div
          className="gearbox"
          role="group"
          aria-label="Selector de marchas"
        >
          <Gauge className="w-4 h-4 text-[var(--ec-yellow)] mx-1" aria-hidden="true" />
          {GEARS.map((g) => (
            <button
              key={String(g)}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onSetGear(g);
              }}
              className={`gearbox-btn w-10 h-9 ${gear === g ? 'is-on' : ''}`}
              style={gearStyle(g)}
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
        className="touch-btn absolute left-0 top-1 w-12 h-12 !border-[var(--ec-red)] text-rose-100"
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
        className="touch-btn absolute left-[58px] top-1 w-12 h-12 !border-[#34d399] text-emerald-200"
        aria-label={hornLabel}
      >
        <HornIcon className="w-4 h-4" />
        <span className="text-[7px] font-black uppercase leading-none mt-0.5">{hornLabel}</span>
      </button>

      {/* Turbo NOS button */}
      <button
        type="button"
        {...hold('gas')}
        className="touch-btn absolute left-[116px] top-1 w-12 h-12 !bg-[#fb923c] !border-[var(--ink)] text-[var(--ink)]"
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
          className="touch-btn absolute right-0 top-1 w-12 h-12 !border-[#38bdf8] text-sky-200"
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
        className="pedal pedal-brake absolute left-4 bottom-1 w-24 h-16"
        aria-label={brakeLabel}
      >
        <span className="pedal-grip" aria-hidden="true" />
        <span>{brakeLabel}</span>
        <span className="pedal-grip" aria-hidden="true" />
      </button>

      {/* Realistic Gas / Accelerator Pedal (tall vertical aluminum pedal) */}
      <button
        type="button"
        {...hold('gas')}
        className="pedal pedal-gas absolute right-1 bottom-1 w-20 h-24"
        aria-label={gasLabel}
      >
        <span className="pedal-grip" aria-hidden="true" />
        <Gauge className="w-6 h-6" aria-hidden="true" />
        <span>{gasLabel}</span>
        <span className="pedal-grip" aria-hidden="true" />
      </button>
      </div>
    </div>
  );
}
