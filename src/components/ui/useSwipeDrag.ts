import { useRef, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';

export type SwipeDirection = 'next' | 'prev';

export interface UseSwipeDragOptions {
  /** Se llama cuando el gesto supera el umbral (distancia o velocidad). */
  onSwipe: (direction: SwipeDirection) => void;
  /** Si hay destino en esa dirección; si no, el elemento rebota (rubber-band). */
  canSwipe: (direction: SwipeDirection) => boolean;
  /** Distancia mínima en px para confirmar. Por defecto, 30 % del ancho (máx. 120 px). */
  distanceThreshold?: number;
  /** Velocidad mínima en px/ms para un «fling» corto. */
  velocityThreshold?: number;
}

/** Píxeles de movimiento horizontal antes de decidir que el gesto es un arrastre. */
const INTENT_SLOP = 8;

/**
 * Arrastre horizontal que sigue al dedo 1:1 y se puede interrumpir.
 * Escribe el transform directamente en el elemento (sin re-render por frame).
 * Los toques cortos siguen llegando a los botones de dentro.
 */
export function useSwipeDrag<T extends HTMLElement>({
  onSwipe,
  canSwipe,
  distanceThreshold,
  velocityThreshold = 0.45,
}: UseSwipeDragOptions) {
  const ref = useRef<T | null>(null);
  const g = useRef<{
    id: number;
    x0: number;
    y0: number;
    dragging: boolean;
    lastX: number;
    lastT: number;
    v: number;
    dx: number;
  } | null>(null);

  const setX = (dx: number, animate: boolean) => {
    const el = ref.current;
    if (!el) return;
    el.style.transition = animate ? 'transform 320ms cubic-bezier(0.2, 0.9, 0.3, 1.15)' : 'none';
    el.style.transform = dx === 0 ? '' : `translateX(${dx}px) rotate(${dx / 60}deg)`;
  };

  const onPointerDown = (e: ReactPointerEvent<T>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (ref.current) delete ref.current.dataset.dragged;
    g.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dragging: false, lastX: e.clientX, lastT: e.timeStamp, v: 0, dx: 0 };
  };

  const onPointerMove = (e: ReactPointerEvent<T>) => {
    const s = g.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x0;
    const dy = e.clientY - s.y0;
    if (!s.dragging) {
      if (Math.abs(dx) < INTENT_SLOP) return;
      // Gesto más vertical que horizontal: no es nuestro.
      if (Math.abs(dy) > Math.abs(dx)) {
        g.current = null;
        return;
      }
      s.dragging = true;
      if (ref.current) {
        ref.current.dataset.dragged = '1';
        ref.current.setPointerCapture(e.pointerId);
      }
    }
    const dt = Math.max(1, e.timeStamp - s.lastT);
    s.v = 0.8 * ((e.clientX - s.lastX) / dt) + 0.2 * s.v;
    s.lastX = e.clientX;
    s.lastT = e.timeStamp;
    const dir: SwipeDirection = dx < 0 ? 'next' : 'prev';
    // Sin destino: resistencia creciente (rubber-band).
    s.dx = canSwipe(dir) ? dx : Math.sign(dx) * 60 * (1 - Math.exp(-Math.abs(dx) / 160));
    setX(s.dx, false);
  };

  const finish = (e: ReactPointerEvent<T>, cancelled: boolean) => {
    const s = g.current;
    if (!s || s.id !== e.pointerId) return;
    g.current = null;
    if (!s.dragging) return;
    const width = ref.current?.offsetWidth ?? 300;
    const threshold = distanceThreshold ?? Math.min(120, width * 0.3);
    const dir: SwipeDirection = s.dx < 0 ? 'next' : 'prev';
    const flung = Math.abs(s.v) > velocityThreshold && Math.sign(s.v) === Math.sign(s.dx);
    if (!cancelled && canSwipe(dir) && (Math.abs(s.dx) > threshold || flung)) {
      setX(0, false);
      onSwipe(dir);
    } else {
      setX(0, true);
    }
  };

  return {
    ref,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (e: ReactPointerEvent<T>) => finish(e, false),
      onPointerCancel: (e: ReactPointerEvent<T>) => finish(e, true),
      // Evita que un arrastre termine «clicando» un botón del boleto.
      onClickCapture: (e: ReactMouseEvent<T>) => {
        if (ref.current?.dataset.dragged === '1') {
          e.stopPropagation();
          e.preventDefault();
        }
      },
    },
  };
}
