import { Settings } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DIFFICULTY_CONFIGS } from '../game/skinsAndShop';
import type { DifficultyId } from '../game/types';

interface DifficultyReminderProps {
  difficulty: DifficultyId;
  /** Cuánto se queda en pantalla (ms). */
  durationMs?: number;
}

/**
 * Cartelito que baja al empezar un nivel: recuerda la dificultad actual
 * y que se puede cambiar en Ajustes. Se monta de nuevo (con otra `key`) en cada partida.
 * No bloquea toques: es solo informativo.
 */
export function DifficultyReminder({ difficulty, durationMs = 4200 }: DifficultyReminderProps) {
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const leave = window.setTimeout(() => setLeaving(true), durationMs);
    const remove = window.setTimeout(() => setGone(true), durationMs + 300);
    return () => {
      window.clearTimeout(leave);
      window.clearTimeout(remove);
    };
  }, [durationMs]);

  if (gone) return null;
  const config = DIFFICULTY_CONFIGS[difficulty];

  return (
    <div className="fixed inset-x-0 top-0 z-[60] flex justify-center pointer-events-none safe-hud">
      <div role="status" className={`difficulty-reminder ${leaving ? 'is-leaving' : ''}`}>
        <span
          className="shrink-0 font-headline uppercase text-[13px] tracking-wider px-2 py-0.5 rounded-sm border-2 border-black text-white"
          style={{ backgroundColor: config.badgeColor }}
        >
          {config.label}
        </span>
        <span className="text-[13px] leading-tight">
          Recuerda: puedes cambiar la dificultad en{' '}
          <span className="inline-flex items-center gap-0.5 font-bold whitespace-nowrap">
            <Settings className="w-3.5 h-3.5" aria-hidden="true" />
            Ajustes
          </span>
        </span>
      </div>
    </div>
  );
}
