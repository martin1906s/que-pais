import type { LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cx } from './cx';
import { uiConfirm, uiTick } from './feedback';

export interface HoldButtonProps {
  /** Texto en reposo (p. ej. «Mantén para reiniciar»). */
  label: string;
  /** Texto mientras se mantiene presionado. */
  holdingLabel?: string;
  icon?: LucideIcon;
  /** Tiempo que hay que mantener presionado, en ms. */
  durationMs?: number;
  onConfirm: () => void;
  className?: string;
}

/**
 * Botón para acciones peligrosas: hay que MANTENERLO presionado hasta que se llena.
 * Si se suelta antes, se cancela. Funciona con dedo, ratón y teclado (Enter/Espacio).
 */
export function HoldButton({
  label,
  holdingLabel = 'Sigue presionando…',
  icon: Icon,
  durationMs = 1200,
  onConfirm,
  className,
}: HoldButtonProps) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const startRef = useRef(0);
  const frameRef = useRef(0);
  const doneRef = useRef(false);

  const stop = () => {
    cancelAnimationFrame(frameRef.current);
    setHolding(false);
    if (!doneRef.current) setProgress(0);
  };

  const start = () => {
    if (holding) return;
    doneRef.current = false;
    setHolding(true);
    uiTick();
    startRef.current = performance.now();
    const step = () => {
      const p = Math.min(1, (performance.now() - startRef.current) / durationMs);
      setProgress(p);
      if (p >= 1) {
        doneRef.current = true;
        setHolding(false);
        uiConfirm();
        onConfirm();
        setProgress(0);
        return;
      }
      frameRef.current = requestAnimationFrame(step);
    };
    frameRef.current = requestAnimationFrame(step);
  };

  useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        start();
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onPointerLeave={stop}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === 'Enter' || e.key === ' ') stop();
      }}
      onContextMenu={(e) => e.preventDefault()}
      className={cx('poster-btn poster-btn-red min-h-12 py-2 px-4 text-[16px] leading-tight w-full overflow-hidden select-none', className)}
      aria-label={`${label} (mantén presionado)`}
    >
      <span
        className="absolute inset-y-0 left-0 bg-black/35 pointer-events-none"
        style={{ width: `${progress * 100}%` }}
        aria-hidden="true"
      />
      <span className="relative flex items-center gap-2">
        {Icon && <Icon className="w-5 h-5" aria-hidden="true" />}
        {holding ? holdingLabel : label}
      </span>
    </button>
  );
}
