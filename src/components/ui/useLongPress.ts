import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react';

/** Distancia (px) a partir de la cual el dedo ya está arrastrando, no presionando. */
const MOVE_TOLERANCE = 12;

/**
 * Al soltar tras mantener, el navegador puede mandar un clic sobre lo que haya bajo el dedo
 * (p. ej. el fondo de la ventana recién abierta, que se cerraría). Ese clic se descarta.
 */
function swallowNextClick() {
  const off = () => {
    window.removeEventListener('click', stop, true);
    window.removeEventListener('pointerdown', off, true);
  };
  const stop = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
    off();
  };
  window.addEventListener('click', stop, true);
  // Si empieza otra presión es que ese clic ya no va a llegar.
  window.addEventListener('pointerdown', off, true);
}

/**
 * Un toque hace una cosa y mantener presionado hace otra. El teclado (Enter/Espacio)
 * cuenta como toque. Las propiedades se esparcen sobre un <button>.
 */
export function useLongPress(onTap: () => void, onHold: () => void, holdMs = 450) {
  const timer = useRef<number | null>(null);
  const start = useRef({ x: 0, y: 0 });

  const cancel = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => cancel, []);

  return {
    onPointerDown: (e: PointerEvent) => {
      cancel();
      start.current = { x: e.clientX, y: e.clientY };
      timer.current = window.setTimeout(() => {
        swallowNextClick();
        navigator.vibrate?.(18);
        onHold();
      }, holdMs);
    },
    onPointerMove: (e: PointerEvent) => {
      if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > MOVE_TOLERANCE) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onClick: onTap,
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
  };
}
