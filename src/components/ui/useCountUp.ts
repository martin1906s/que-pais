import { useEffect, useRef, useState } from 'react';

/**
 * Número que se anima hasta `target` (p. ej. la platica al comprar).
 * Usa ease-out y respeta `prefers-reduced-motion` (salta directo).
 */
export function useCountUp(target: number, durationMs = 600): number {
  const [value, setValue] = useState(target);
  const fromRef = useRef(target);
  const valueRef = useRef(target);
  valueRef.current = value;

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || valueRef.current === target) {
      setValue(target);
      return;
    }
    fromRef.current = valueRef.current;
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(fromRef.current + (target - fromRef.current) * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    // Si llega otro cambio a mitad, se parte desde el valor visible (interrumpible).
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);

  return value;
}
