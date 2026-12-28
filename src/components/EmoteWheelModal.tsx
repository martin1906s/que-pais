import {
  Drum,
  Flag,
  Flame,
  Hand,
  Music,
  Sparkles,
  Trophy,
  Wind,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { QuickEmoteId } from '../game/types';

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

/**
 * 8-slot radial emote/dance selector wheel with 100% Ecuadorian moves and crisp vector icons.
 */
export function EmoteWheelModal({ open, onSelect, onClose }: EmoteWheelModalProps) {
  if (!open) return null;

  const radius = 104;

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-black/35 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-label="Selector de emotes y bailes"
    >
      <div
        className="relative w-[276px] h-[276px] rounded-full bg-slate-950/75 border-2 border-amber-400/50 shadow-2xl flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="w-14 h-14 rounded-full bg-slate-900 border-2 border-white/30 text-white flex items-center justify-center hover:bg-slate-800 shadow-lg"
          aria-label="Cerrar rueda de emotes"
        >
          <X className="w-6 h-6" />
        </button>

        {EMOTE_WHEEL_OPTIONS.map((opt, idx) => {
          const Icon = opt.icon;
          const angle = (idx / EMOTE_WHEEL_OPTIONS.length) * Math.PI * 2 - Math.PI / 2;
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                onSelect(opt.id);
                onClose();
              }}
              className="absolute w-16 h-16 -ml-8 -mt-8 rounded-full bg-slate-900/95 border-2 flex flex-col items-center justify-center gap-1 shadow-lg hover:scale-110 active:scale-95 transition-transform"
              style={{
                left: `calc(50% + ${x}px)`,
                top: `calc(50% + ${y}px)`,
                borderColor: opt.color,
              }}
            >
              <Icon className="w-5 h-5" style={{ color: opt.color }} aria-hidden="true" />
              <span className="text-[9px] font-black uppercase tracking-tight text-white leading-none">
                {opt.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
