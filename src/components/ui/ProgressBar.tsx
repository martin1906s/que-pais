import { cx } from './cx';

export interface ProgressBarProps {
  value: number;
  max: number;
  /** Texto para lectores de pantalla (p. ej. «Logros desbloqueados»). */
  label: string;
  className?: string;
}

/** Barra de progreso con borde negro y relleno tricolor. */
export function ProgressBar({ value, max, label, className }: ProgressBarProps) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={cx('h-3.5 rounded-full border-2 border-black bg-[#3a3a3a] overflow-hidden', className)}
    >
      <div className="tricolor h-full transition-[width] duration-500 ease-out" style={{ width: `${pct}%` }} />
    </div>
  );
}
