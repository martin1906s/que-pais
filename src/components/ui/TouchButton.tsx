import type { LucideIcon } from 'lucide-react';
import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';
import { cx } from './cx';

export type TouchButtonTone = 'yellow' | 'blue' | 'red' | 'green' | 'orange' | 'paper' | 'dark';

export interface TouchButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon;
  /** Texto corto bajo el icono. Si no se da, usa `aria-label` solamente. */
  caption?: ReactNode;
  tone?: TouchButtonTone;
  /** Lado del botón en px (mínimo táctil 44). */
  size?: number;
  /** Recarga de 0 a 1: mientras falte, una sombra cubre la porción pendiente. */
  ready?: number;
  /** Latido para llamar la atención (p. ej. Furia lista). */
  pulse?: boolean;
  children?: ReactNode;
}

const TONES: Record<TouchButtonTone, { fill: string; ink: string }> = {
  yellow: { fill: '#ffd100', ink: '#111111' },
  blue: { fill: '#034ea2', ink: '#ffffff' },
  red: { fill: '#e31d1c', ink: '#ffffff' },
  green: { fill: '#1f9d55', ink: '#ffffff' },
  orange: { fill: '#f97316', ink: '#111111' },
  paper: { fill: '#fdf6e3', ink: '#111111' },
  dark: { fill: '#2b2b2b', ink: '#ffffff' },
};

/** Contorno dentado de tapa de botella (21 dientes, como una tapa corona). */
const CAP_PATH = (() => {
  const teeth = 21;
  const points: string[] = [];
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2 - Math.PI / 2;
    const half = Math.PI / teeth;
    const at = (angle: number, r: number) =>
      `${(50 + Math.cos(angle) * r).toFixed(2)} ${(50 + Math.sin(angle) * r).toFixed(2)}`;
    points.push(`${i === 0 ? 'M' : 'L'}${at(a, 48)}`, `Q${at(a + half, 40)} ${at(a + half * 2, 48)}`);
  }
  return `${points.join(' ')} Z`;
})();

/**
 * Botón táctil con forma de tapa de cola. El diseño vive en `.cap` (index.css):
 * sombra dura que se hunde al presionar, sin transiciones pesadas.
 */
export function TouchButton({
  icon: Icon,
  caption,
  tone = 'dark',
  size = 56,
  ready = 1,
  pulse,
  className,
  style,
  children,
  type = 'button',
  onContextMenu,
  ...rest
}: TouchButtonProps) {
  const { fill, ink } = TONES[tone];
  const charging = ready < 0.99;
  return (
    <button
      type={type}
      className={cx('cap', pulse && 'is-pulse', charging && 'is-charging', className)}
      style={{ width: size, height: size, color: ink, ...style } as CSSProperties}
      onContextMenu={onContextMenu ?? ((e) => e.preventDefault())}
      {...rest}
    >
      <svg viewBox="0 0 100 100" className="cap-shape" aria-hidden="true">
        <path d={CAP_PATH} fill={fill} stroke="#111" strokeWidth="4" strokeLinejoin="round" />
        <circle cx="50" cy="50" r="34" fill="none" stroke="#fff" strokeOpacity="0.65" strokeWidth="2.5" />
        {/* Brillo de metal */}
        <path d="M24 38 A30 30 0 0 1 48 21" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="6" strokeLinecap="round" />
      </svg>
      {charging && (
        <span
          className="cap-cooldown"
          style={{ background: `conic-gradient(transparent ${ready * 360}deg, rgba(0,0,0,0.62) 0)` }}
          aria-hidden="true"
        />
      )}
      <span className="cap-face">
        <Icon style={{ width: size * 0.34, height: size * 0.34 }} strokeWidth={2.6} aria-hidden="true" />
        {caption && (
          <span className="cap-caption" style={{ fontSize: Math.max(10, size * 0.16) }}>
            {caption}
          </span>
        )}
      </span>
      {children}
    </button>
  );
}
