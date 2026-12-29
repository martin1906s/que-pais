import { X, type LucideIcon } from 'lucide-react';
import { useRef, type CSSProperties } from 'react';
import { cx } from './cx';
import { uiTick } from './feedback';
import { useOverlay } from './overlayStack';

export interface RadialWheelOption<T extends string> {
  id: T;
  icon: LucideIcon;
  label: string;
  color: string;
}

export interface RadialWheelProps<T extends string> {
  open: boolean;
  /** Rótulo tipo sticker encima de la rueda (p. ej. «Vehículos»). */
  title: string;
  /** Nombre del diálogo para lectores de pantalla. */
  label: string;
  options: readonly RadialWheelOption<T>[];
  /** Opción marcada como actual (se pinta con su color). */
  current?: T;
  onSelect: (id: T) => void;
  onClose: () => void;
  /** Distancia del centro a cada casilla, en px. */
  radius?: number;
}

/**
 * Rueda radial con estética de cartel: disco tinta con aro blanco, casillas redondas
 * con su color y un botón central para cerrar. Escape / atrás también la cierran.
 */
export function RadialWheel<T extends string>({
  open,
  title,
  label,
  options,
  current,
  onSelect,
  onClose,
  radius = 112,
}: RadialWheelProps<T>) {
  const wheelRef = useRef<HTMLDivElement>(null);
  useOverlay(open, onClose, wheelRef);

  if (!open) return null;

  const size = radius * 2 + 84;

  return (
    <div
      className="modal-backdrop fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-black/55"
      onClick={onClose}
    >
      <div
        ref={wheelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="wheel flex items-center justify-center"
        style={{ width: size, height: size }}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="wheel-title sticker" aria-hidden="true">
          {title}
        </span>

        <button
          type="button"
          onClick={onClose}
          className="wheel-center poster-btn poster-btn-paper p-0"
          aria-label="Cerrar"
          autoFocus
        >
          <X className="w-6 h-6" aria-hidden="true" />
        </button>

        {options.map((opt, idx) => {
          const Icon = opt.icon;
          const angle = (idx / options.length) * Math.PI * 2 - Math.PI / 2;
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius;
          const active = current === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                uiTick();
                onSelect(opt.id);
                onClose();
              }}
              aria-pressed={current === undefined ? undefined : active}
              className={cx('wheel-slot', active && 'is-on')}
              style={
                {
                  left: `calc(50% + ${x.toFixed(1)}px)`,
                  top: `calc(50% + ${y.toFixed(1)}px)`,
                  '--slot-accent': opt.color,
                  '--i': idx,
                } as CSSProperties
              }
            >
              <span className="wheel-slot-icon" aria-hidden="true">
                <Icon />
              </span>
              <span className="wheel-slot-label">{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
