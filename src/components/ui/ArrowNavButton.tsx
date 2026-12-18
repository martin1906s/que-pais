import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cx } from './cx';

export interface ArrowNavButtonProps {
  direction: 'prev' | 'next';
  /** Nombre accesible, p. ej. «Capítulo siguiente». */
  label: string;
  /** Texto corto del destino bajo la flecha, p. ej. el año. */
  caption?: string;
  disabled?: boolean;
  onClick: () => void;
  className?: string;
}

/**
 * Flecha grande de navegación tipo señal de vía: cartel amarillo que se inclina
 * hacia donde apunta, con el destino debajo. Desactivada se ve como un hueco punteado.
 */
export function ArrowNavButton({ direction, label, caption, disabled, onClick, className }: ArrowNavButtonProps) {
  const Icon = direction === 'next' ? ChevronRight : ChevronLeft;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={caption ? `${label}: ${caption}` : label}
      className={cx('arrow-nav group', direction === 'next' ? 'arrow-nav-next' : 'arrow-nav-prev', className)}
    >
      <span className="arrow-nav-sign">
        <Icon className="w-8 h-8 stroke-[3.5]" aria-hidden="true" />
      </span>
      {caption && !disabled && <span className="arrow-nav-caption">{caption}</span>}
    </button>
  );
}
