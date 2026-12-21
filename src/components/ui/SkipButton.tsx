import { FastForward } from 'lucide-react';
import { cx } from './cx';
import { uiTick } from './feedback';

export interface SkipButtonProps {
  onSkip: () => void;
  label?: string;
  className?: string;
}

/**
 * Botón «Saltar» para escenas e intros: grande (48 px), de cartel, y responde
 * al tocar (pointerdown) para no perder el toque mientras la escena se mueve.
 */
export function SkipButton({ onSkip, label = 'Saltar', className }: SkipButtonProps) {
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault();
        uiTick();
        onSkip();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSkip();
        }
      }}
      className={cx('skip-btn pointer-events-auto', className)}
      aria-label={`${label} escena`}
    >
      <span>{label}</span>
      <FastForward className="w-5 h-5 fill-current" aria-hidden="true" />
    </button>
  );
}
