import { X, type LucideIcon } from 'lucide-react';
import { useId, useRef, type ReactNode } from 'react';
import { cx } from './cx';
import { IconButton } from './IconButton';
import { useOverlay } from './overlayStack';

export interface ModalProps {
  open: boolean;
  title: ReactNode;
  icon?: LucideIcon;
  /** Texto pequeño a la derecha del título (p. ej. «3/9»). */
  meta?: ReactNode;
  onClose: () => void;
  /** Ancho máximo del panel. */
  size?: 'sm' | 'md' | 'lg';
  children: ReactNode;
  className?: string;
  /**
   * Sin caja ni encabezado: el contenido (p. ej. el pasaporte) es la ventana y trae
   * su propio botón de cerrar. El título queda solo para lectores de pantalla.
   */
  bare?: boolean;
}

const SIZE_CLASS = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-2xl',
};

/**
 * Ventana modal: se cierra tocando fuera, con Escape o con la X (44 px).
 * El contenido se desplaza si la pantalla es baja; el encabezado queda fijo.
 */
export function Modal({ open, title, icon: Icon, meta, onClose, size = 'md', children, className, bare = false }: ModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  // Escape / botón atrás cierran solo esta ventana si está encima; foco atrapado dentro.
  useOverlay(open, onClose, panelRef);

  if (!open) return null;

  if (bare) {
    return (
      <div
        className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 safe-hud"
        onClick={onClose}
      >
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className={cx('modal-panel w-full max-h-full overflow-y-auto', SIZE_CLASS[size], className)}
          onClick={(e) => e.stopPropagation()}
        >
          <h2 id={titleId} className="sr-only">
            {title}
          </h2>
          {children}
        </div>
      </div>
    );
  }

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 safe-hud"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cx(
          'modal-panel poster-panel w-full max-h-full flex flex-col overflow-hidden',
          SIZE_CLASS[size],
          className,
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="tricolor h-1.5 shrink-0" aria-hidden="true" />
        <header className="shrink-0 flex items-center justify-between gap-3 px-4 py-2.5 border-b-2 border-white/15">
          <div className="flex items-center gap-2.5 min-w-0">
            {Icon && <Icon className="w-6 h-6 shrink-0 text-[var(--ec-yellow)]" aria-hidden="true" />}
            <h2 id={titleId} className="font-headline uppercase tracking-wide text-[24px] leading-none truncate">
              {title}
            </h2>
            {meta && <span className="font-mono-num text-[14px] font-bold text-white/70 shrink-0">{meta}</span>}
          </div>
          <IconButton icon={X} label="Cerrar" onClick={onClose} autoFocus />
        </header>
        <div className="flex-1 min-h-0 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
