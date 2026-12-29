import {
  Bike,
  Bus,
  Car,
  Flame,
  Footprints,
  Gauge,
  Plane,
  Ship,
  Truck,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { GtaVehicleChoice } from './GtaPhoneModal';

export interface VehicleWheelOption {
  id: GtaVehicleChoice;
  icon: LucideIcon;
  label: string;
  color: string;
}

export const VEHICLE_WHEEL_OPTIONS: readonly VehicleWheelOption[] = [
  { id: 'foot', icon: Footprints, label: 'A Pie', color: '#94A3B8' },
  { id: 'taxi', icon: Car, label: 'Taxi', color: '#FACC15' },
  { id: 'pickup', icon: Truck, label: '4x4', color: '#38BDF8' },
  { id: 'bus', icon: Bus, label: 'Bus', color: '#10B981' },
  { id: 'moto', icon: Gauge, label: 'Moto', color: '#F97316' },
  { id: 'bike', icon: Bike, label: 'Bici', color: '#22C55E' },
  { id: 'kart', icon: Flame, label: 'Coche de Madera', color: '#F59E0B' },
  { id: 'helicopter', icon: Plane, label: 'Heli', color: '#A855F7' },
  { id: 'boat', icon: Ship, label: 'Lancha', color: '#0EA5E9' },
];

interface VehicleWheelModalProps {
  open: boolean;
  current: GtaVehicleChoice;
  onSelect: (vehicle: GtaVehicleChoice) => void;
  onClose: () => void;
}

/**
 * 8-slot radial vehicle selector wheel (matching the Emote Wheel UX) with crisp Lucide vector icons.
 */
export function VehicleWheelModal({ open, current, onSelect, onClose }: VehicleWheelModalProps) {
  if (!open) return null;

  const radius = 112;

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-black/35 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-label="Selector radial de vehículos"
    >
      <div
        className="relative w-[292px] h-[292px] rounded-full bg-slate-950/80 border-2 border-sky-400/50 shadow-2xl flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="w-14 h-14 rounded-full bg-slate-900 border-2 border-white/30 text-white flex items-center justify-center hover:bg-slate-800 shadow-lg"
          aria-label="Cerrar selector de vehículos"
        >
          <X className="w-6 h-6" />
        </button>

        {VEHICLE_WHEEL_OPTIONS.map((opt, idx) => {
          const Icon = opt.icon;
          const angle = (idx / VEHICLE_WHEEL_OPTIONS.length) * Math.PI * 2 - Math.PI / 2;
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius;
          const active = current === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                onSelect(opt.id);
                onClose();
              }}
              className={`absolute w-16 h-16 -ml-8 -mt-8 rounded-full border-2 flex flex-col items-center justify-center gap-1 shadow-lg hover:scale-110 active:scale-95 transition-transform ${
                active ? 'bg-sky-950 ring-2 ring-white/70' : 'bg-slate-900/95'
              }`}
              style={{
                left: `calc(50% + ${x}px)`,
                top: `calc(50% + ${y}px)`,
                borderColor: opt.color,
              }}
            >
              <Icon className="w-5 h-5" style={{ color: opt.color }} aria-hidden="true" />
              <span className="text-[8px] font-black uppercase tracking-tight text-white leading-tight text-center px-0.5">
                {opt.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
