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
import type { CSSProperties, ReactNode } from 'react';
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

/** Colores planos del cartel: fondo y tinta que se lee encima. */
export const TONES = {
  blue: ['#034ea2', '#ffffff'],
  red: ['#e31d1c', '#ffffff'],
  yellow: ['#ffd100', '#111111'],
  green: ['#1f9d55', '#ffffff'],
  orange: ['#f97316', '#111111'],
  purple: ['#6d28d9', '#ffffff'],
  cyan: ['#22d3ee', '#111111'],
  pink: ['#c2185b', '#ffffff'],
  sky: ['#7dd3fc', '#111111'],
  paper: ['#ffffff', '#111111'],
} as const;
export type Tone = keyof typeof TONES;

export const toneStyle = (tone: Tone): CSSProperties =>
  ({ '--tone': TONES[tone][0], '--tone-fg': TONES[tone][1] }) as CSSProperties;

export const PHONE_APP_META: Record<PhoneAppTab, { title: string; icon: LucideIcon; tone: Tone }> = {
  gps: { title: 'GPS Ecuador', icon: MapPin, tone: 'blue' },
  radio: { title: 'Radio FM 593', icon: Radio, tone: 'red' },
  cars: { title: 'Vehículos & Taxi', icon: Car, tone: 'yellow' },
  gigs: { title: 'Carreras & Chamba', icon: Navigation, tone: 'green' },
  tuning: { title: 'Taller & Tuneo', icon: Wrench, tone: 'cyan' },
  events: { title: 'Eventos 593', icon: PartyPopper, tone: 'orange' },
  codes: { title: 'Claves 593', icon: Hash, tone: 'purple' },
};

interface HomeAppIconProps {
  label: string;
  icon: LucideIcon;
  tone: Tone;
  onClick: () => void;
  badge?: string;
  pulse?: boolean;
}

/** Ícono de app como calcomanía pegada en la pantalla. */
export function HomeAppIcon({ label, icon: Icon, tone, onClick, badge, pulse }: HomeAppIconProps) {
  return (
    <button type="button" onClick={onClick} className="phone-app" style={toneStyle(tone)}>
      <span className={`phone-app-icon ${pulse ? 'animate-pulse' : ''}`}>
        <Icon aria-hidden="true" />
        {badge && <span className="phone-app-badge">{badge}</span>}
      </span>
      <span className="phone-app-label">{label}</span>
    </button>
  );
}

interface PhoneRowProps {
  icon: LucideIcon;
  title: ReactNode;
  sub?: ReactNode;
  /** Dato a la derecha: premio, frecuencia, región… */
  meta?: ReactNode;
  tone: Tone;
  /** Color propio (emisoras); reemplaza el fondo del ícono. */
  color?: string;
  active?: boolean;
  dashed?: boolean;
  onClick: () => void;
}

/** Fila de lista compartida por todas las apps del celular. */
export function PhoneRow({ icon: Icon, title, sub, meta, tone, color, active, dashed, onClick }: PhoneRowProps) {
  const style = color ? ({ '--tone': color, '--tone-fg': '#111111' } as CSSProperties) : toneStyle(tone);
  return (
    <button
      type="button"
      onClick={onClick}
      className={`phone-row ${active ? 'is-active' : ''} ${dashed ? 'is-dashed' : ''}`}
      style={style}
      aria-pressed={active}
    >
      <span className="phone-row-icon">
        <Icon aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="phone-row-title">{title}</span>
        {sub && <span className="phone-row-sub">{sub}</span>}
      </span>
      {meta && <span className="phone-row-meta">{meta}</span>}
    </button>
  );
}
