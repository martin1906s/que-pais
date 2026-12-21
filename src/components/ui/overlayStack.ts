import { useEffect, useRef, type RefObject } from 'react';

/**
 * Pila de ventanas (pausa, ajustes, resumen…). Solo la de arriba recibe
 * «atrás»: Escape en teclado o el botón atrás de Android cierran esa y nada
 * más, y el foco del teclado/control queda atrapado dentro de ella.
 *
 * Cada ventana llama a useOverlay mientras está abierta; App pregunta a
 * closeTopOverlay() antes de su propia lógica del botón atrás.
 */

interface OverlayEntry {
  id: number;
  /** null = la ventana no se cierra con «atrás» (p. ej. aviso legal). */
  onBack: (() => void) | null;
  ref: RefObject<HTMLElement | null>;
}

const stack: OverlayEntry[] = [];
let nextId = 1;
let listening = false;

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const top = () => stack[stack.length - 1];

/** Cierra la ventana de arriba. Devuelve true si había alguna (aunque no se deje cerrar). */
export function closeTopOverlay(): boolean {
  const entry = top();
  if (!entry) return false;
  entry.onBack?.();
  return true;
}

export function hasOpenOverlay(): boolean {
  return stack.length > 0;
}

function onKeyDown(e: KeyboardEvent) {
  const entry = top();
  if (!entry) return;
  if (e.key === 'Escape') {
    // Fase de captura en window: llega antes que el motor del juego, que
    // si no también pausaría/reanudaría con la misma tecla.
    e.preventDefault();
    e.stopImmediatePropagation();
    entry.onBack?.();
    return;
  }
  if (e.key !== 'Tab') return;
  const root = entry.ref.current;
  if (!root) return;
  const items = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => el.offsetParent !== null || el === document.activeElement,
  );
  if (items.length === 0) {
    e.preventDefault();
    root.focus();
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement as HTMLElement | null;
  const inside = active ? root.contains(active) : false;
  if (e.shiftKey && (active === first || !inside)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (active === last || !inside)) {
    e.preventDefault();
    first.focus();
  }
}

function ensureListener() {
  if (listening) return;
  window.addEventListener('keydown', onKeyDown, true);
  listening = true;
}

/**
 * Registra una ventana abierta. `onBack` se llama con Escape / botón atrás
 * cuando es la de arriba; pasa null para que «atrás» no la cierre.
 * Al cerrarse devuelve el foco a lo que estaba enfocado antes.
 */
export function useOverlay(
  open: boolean,
  onBack: (() => void) | null,
  ref: RefObject<HTMLElement | null>,
): void {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!open) return;
    ensureListener();
    const entry: OverlayEntry = {
      id: nextId++,
      onBack: onBackRef.current ? () => onBackRef.current?.() : null,
      ref,
    };
    stack.push(entry);
    const previous = document.activeElement as HTMLElement | null;
    // Si nada dentro tomó el foco (autoFocus), enfoca la ventana misma.
    const raf = requestAnimationFrame(() => {
      const root = ref.current;
      if (root && !root.contains(document.activeElement)) {
        if (!root.hasAttribute('tabindex')) root.setAttribute('tabindex', '-1');
        root.focus({ preventScroll: true });
      }
    });
    return () => {
      cancelAnimationFrame(raf);
      const i = stack.findIndex((s) => s.id === entry.id);
      if (i >= 0) stack.splice(i, 1);
      if (previous && document.contains(previous)) previous.focus({ preventScroll: true });
    };
  }, [open, ref]);
}
