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
  /**
   * `disc`: casillas redondas sobre un disco (gestos).
   * `plates`: redondel con placas ecuatorianas y un volante al centro (vehículos).
   */
  variant?: 'disc' | 'plates';
}

/** Volante de carro (botón central para cerrar la rueda de vehículos). */
function SteeringWheel() {
  return (
    <svg viewBox="0 0 48 48" className="wheel-steer" aria-hidden="true">
      <circle cx="24" cy="24" r="20" fill="none" stroke="#111" strokeWidth="7" />
      <circle cx="24" cy="24" r="20" fill="none" stroke="#2b2b2b" strokeWidth="4" />
      <path d="M6 22h12M30 22h12M24 30v13" stroke="#111" strokeWidth="6" strokeLinecap="round" />
      <path d="M6 22h12M30 22h12M24 30v13" stroke="#3a3a3a" strokeWidth="3" strokeLinecap="round" />
      <circle cx="24" cy="24" r="8.5" fill="var(--ec-yellow)" stroke="#111" strokeWidth="2.5" />
      <path d="M20.5 20.5l7 7M27.5 20.5l-7 7" stroke="#111" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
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
  variant = 'disc',
}: RadialWheelProps<T>) {
  const wheelRef = useRef<HTMLDivElement>(null);
  useOverlay(open, onClose, wheelRef);

  if (!open) return null;

  const plates = variant === 'plates';
  const size = radius * 2 + (plates ? 96 : 84);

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
        className={cx('wheel flex items-center justify-center', plates && 'is-plates')}
        style={{ width: size, height: size, '--lane-r': `${radius}px` } as CSSProperties}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="wheel-title sticker" aria-hidden="true">
          {title}
        </span>

        {plates ? (
          <span className="wheel-island">
            <button type="button" onClick={onClose} className="wheel-hub" aria-label="Cerrar" autoFocus>
              <SteeringWheel />
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="wheel-center poster-btn poster-btn-paper p-0"
            aria-label="Cerrar"
            autoFocus
          >
            <X className="w-6 h-6" aria-hidden="true" />
          </button>
        )}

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
              className={cx(plates ? 'plate-slot' : 'wheel-slot', active && 'is-on')}
              style={
                {
                  left: `calc(50% + ${x.toFixed(1)}px)`,
                  top: `calc(50% + ${y.toFixed(1)}px)`,
                  '--slot-accent': opt.color,
                  '--i': idx,
                } as CSSProperties
              }
            >
              {plates ? (
                <>
                  <span className="plate-band" aria-hidden="true">
                    Ecuador
                  </span>
                  <span className="plate-body">
                    <Icon aria-hidden="true" />
                    <span className="plate-label">{opt.label}</span>
                  </span>
                  {active && (
                    <span className="plate-stamp" aria-hidden="true">
                      En uso
                    </span>
                  )}
                </>
              ) : (
                <>
                  <span className="wheel-slot-icon" aria-hidden="true">
                    <Icon />
                  </span>
                  <span className="wheel-slot-label">{opt.label}</span>
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
