import { useEffect } from 'react';
import { BellRing, Footprints, Hand, Megaphone, Radio, Zap } from 'lucide-react';
import type { EcuadorVehicleKind } from '../game/engine/openWorldTraffic';

interface VehicleControlsProps {
  vehicle: 'bike' | 'kart' | EcuadorVehicleKind;
  touch: boolean;
  radioLabel?: string;
  onInput: (kind: 'gas' | 'brake', held: boolean) => void;
  onHorn: () => void;
  onNextRadio?: () => void;
  onExit: () => void;
}

export function VehicleControls({ vehicle, touch, radioLabel, onInput, onHorn, onNextRadio, onExit }: VehicleControlsProps) {
  useEffect(() => {
    return () => {
      onInput('gas', false);
      onInput('brake', false);
    };
  }, [onInput]);

  const hold = (kind: 'gas' | 'brake') => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      onInput(kind, true);
    },
    onPointerUp: () => onInput(kind, false),
    onPointerCancel: () => onInput(kind, false),
    onLostPointerCapture: () => onInput(kind, false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const bike = vehicle === 'bike';
  const gasLabel = bike ? 'Pedalear' : 'Acelerar';
  const brakeLabel = bike ? 'Frenar' : 'Derrapar';
  const hornLabel = bike ? 'Timbre' : 'Bocina';
  const HornIcon = bike ? BellRing : Megaphone;

  if (!touch) {
    return (
      <div className="pointer-events-auto flex items-center gap-1.5">
        <button type="button" {...hold('gas')} className="game-btn game-btn-gold text-xs px-3 py-1.5">
          {gasLabel} / Turbo (Shift)
        </button>
        <button type="button" {...hold('brake')} className="game-btn game-btn-blue text-xs px-3 py-1.5">
          {bike ? 'Frenar' : 'Frenar / Derrapar'} (Espacio)
        </button>
        <button type="button" onClick={onHorn} className="game-btn game-btn-emerald text-xs px-3 py-1.5">
          {hornLabel} (H)
        </button>
        {onNextRadio && (
          <button type="button" onClick={onNextRadio} className="game-btn game-btn-blue text-xs px-3 py-1.5 flex items-center gap-1">
            <Radio className="w-3.5 h-3.5" />
            <span>{radioLabel ?? 'Radio'} (R)</span>
          </button>
        )}
        <button type="button" onClick={onExit} className="game-btn game-btn-crimson text-xs px-3 py-1.5">
          Bajarse (F)
        </button>
      </div>
    );
  }

  return (
    <div className="pointer-events-auto relative w-56 h-36">
      <button
        type="button"
        onClick={onExit}
        className="touch-btn absolute left-0 top-2 w-14 h-14 border-rose-200 text-white"
        aria-label="Bajarse"
      >
        <Footprints className="w-5 h-5" />
        <span className="text-[8px] font-black uppercase leading-none mt-0.5">Bajarse</span>
      </button>
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onHorn();
        }}
        className="touch-btn absolute left-[72px] top-0 w-14 h-14 border-emerald-300 text-emerald-200"
        aria-label={hornLabel}
      >
        <HornIcon className="w-5 h-5" />
        <span className="text-[8px] font-black uppercase leading-none mt-0.5">{hornLabel}</span>
      </button>
      {onNextRadio && (
        <button
          type="button"
          onClick={onNextRadio}
          className="touch-btn absolute right-0 top-0 w-14 h-14 border-sky-300 text-sky-200"
          aria-label="Cambiar emisora"
        >
          <Radio className="w-5 h-5" />
          <span className="text-[8px] font-black uppercase leading-none mt-0.5">Radio</span>
        </button>
      )}
      <button
        type="button"
        {...hold('brake')}
        className="touch-btn absolute left-10 bottom-1 w-16 h-16 bg-sky-600/90 border-sky-200 text-white"
        aria-label={brakeLabel}
      >
        <Hand className="w-6 h-6" />
        <span className="text-[9px] font-black uppercase leading-none mt-0.5">{brakeLabel}</span>
      </button>
      <button
        type="button"
        {...hold('gas')}
        className="touch-btn absolute right-0 bottom-1 w-20 h-20 border-[3px] bg-amber-400/95 border-amber-100 text-slate-950"
        aria-label={`${gasLabel} y turbo`}
      >
        <Zap className="w-8 h-8" />
        <span className="text-[10px] font-black uppercase leading-none mt-0.5">{gasLabel}</span>
      </button>
    </div>
  );
}
