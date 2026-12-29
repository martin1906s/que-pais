import {
  Drum,
  Flag,
  Flame,
  Hand,
  Music,
  Sparkles,
  Trophy,
  Wind,
  type LucideIcon,
} from 'lucide-react';
import type { QuickEmoteId } from '../game/types';
import { RadialWheel } from './ui/RadialWheel';

export interface EmoteOption {
  id: QuickEmoteId;
  icon: LucideIcon;
  label: string;
  color: string;
}

export const EMOTE_WHEEL_OPTIONS: readonly EmoteOption[] = [
  { id: 'saludo', icon: Hand, label: 'Saludo', color: '#38BDF8' },
  { id: 'baile', icon: Music, label: 'Sanjuanito', color: '#F472B6' },
  { id: 'bandera', icon: Flag, label: 'Tricolor', color: '#FACC15' },
  { id: 'marimba', icon: Drum, label: 'Marimba', color: '#10B981' },
  { id: 'salsa', icon: Wind, label: 'Salsa Choke', color: '#F97316' },
  { id: 'diablada', icon: Flame, label: 'Diablada', color: '#EF4444' },
  { id: 'gol', icon: Trophy, label: 'Gol', color: '#22C55E' },
  { id: 'carioca', icon: Sparkles, label: 'Carnaval', color: '#A855F7' },
];

interface EmoteWheelModalProps {
  open: boolean;
  onSelect: (emote: QuickEmoteId) => void;
  onClose: () => void;
}

/** Rueda de gestos y bailes ecuatorianos (misma rueda compartida que los vehículos). */
export function EmoteWheelModal({ open, onSelect, onClose }: EmoteWheelModalProps) {
  return (
    <RadialWheel
      open={open}
      title="Gestos"
      label="Selector de emotes y bailes"
      options={EMOTE_WHEEL_OPTIONS}
      onSelect={onSelect}
      onClose={onClose}
      radius={108}
    />
  );
}
