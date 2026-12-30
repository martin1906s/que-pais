import {
  Car,
  Hash,
  MapPin,
  Navigation,
  PartyPopper,
  Radio,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { EcuadorVehicleKind } from '../../game/engine/openWorldTraffic';

export type GtaVehicleChoice = 'foot' | 'bike' | 'kart' | EcuadorVehicleKind;
export type StreetGigKind = 'taxi' | 'delivery' | 'race' | 'bus_route' | 'photo_quest';

export type PhoneTab = 'home' | 'gps' | 'radio' | 'cars' | 'gigs' | 'events' | 'codes' | 'tuning';
export type PhoneAppTab = Exclude<PhoneTab, 'home'>;

export const triggerPhoneHaptic = (ms = 10): void => {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(ms);
    }
  } catch {
    // Ignore unsupported vibrate
  }
};

export const PHONE_APP_META: Record<
  PhoneAppTab,
  { title: string; icon: LucideIcon; accent: string; chipBg: string }
> = {
  gps: { title: 'GPS Ecuador', icon: MapPin, accent: 'text-sky-300', chipBg: 'bg-sky-500/20 border-sky-400/35' },
  radio: { title: 'Radio FM 593', icon: Radio, accent: 'text-rose-300', chipBg: 'bg-rose-500/20 border-rose-400/35' },
  cars: { title: 'Vehículos & Taxi', icon: Car, accent: 'text-amber-300', chipBg: 'bg-amber-500/20 border-amber-400/35' },
  gigs: {
    title: 'Carreras & Chamba',
    icon: Navigation,
    accent: 'text-emerald-300',
    chipBg: 'bg-emerald-500/20 border-emerald-400/35',
  },
  tuning: { title: 'Taller & Tuneo 3D', icon: Wrench, accent: 'text-cyan-300', chipBg: 'bg-cyan-500/20 border-cyan-400/35' },
  events: {
    title: 'Eventos 593',
    icon: PartyPopper,
    accent: 'text-amber-300',
    chipBg: 'bg-amber-500/20 border-amber-400/35',
  },
  codes: {
    title: 'Claves 593',
    icon: Hash,
    accent: 'text-fuchsia-300',
    chipBg: 'bg-fuchsia-500/20 border-fuchsia-400/35',
  },
};

interface HomeAppIconProps {
  label: string;
  icon: LucideIcon;
  gradient: string;
  onClick: () => void;
  badge?: string;
  pulse?: boolean;
}

export function HomeAppIcon({ label, icon: Icon, gradient, onClick, badge, pulse }: HomeAppIconProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col items-center gap-1.5 focus:outline-none"
    >
      <div
        className={`relative w-12 h-12 rounded-[15px] ${gradient} flex items-center justify-center shadow-[0_8px_18px_rgba(0,0,0,0.5),inset_0_1px_1px_rgba(255,255,255,0.55),inset_0_-2px_6px_rgba(0,0,0,0.28)] border border-white/25 group-hover:brightness-110 group-active:scale-90 transition-all duration-150 ${
          pulse ? 'animate-pulse ring-2 ring-rose-400/80' : ''
        }`}
      >
        <span
          className="pointer-events-none absolute inset-x-1 top-0.5 h-5 rounded-t-[12px] opacity-40"
          style={{
            background: 'linear-gradient(180deg, rgba(255,255,255,0.7) 0%, rgba(255,255,255,0) 100%)',
          }}
        />
        <Icon className="relative z-10 w-[22px] h-[22px] text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)]" />
        {badge && (
          <span className="absolute -top-1 -right-1 z-20 px-1.5 py-0.5 rounded-full bg-rose-500 text-[8px] font-black text-white shadow border border-white/40 leading-none">
            {badge}
          </span>
        )}
      </div>
      <span className="text-[10px] font-semibold text-white/95 tracking-tight leading-tight truncate max-w-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
        {label}
      </span>
    </button>
  );
}
