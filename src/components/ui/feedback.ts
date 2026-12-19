import { hapticTap } from '../../game/native';

/**
 * Vibración de la interfaz (nivel «pequeño»: menús, interruptores, pasos de un deslizador).
 * Respeta el ajuste «Vibración háptica» y no hace nada fuera de Android.
 */
export function uiTick(): void {
  void hapticTap('light');
}

/** Confirmación de una acción importante (p. ej. al completar «mantener para confirmar»). */
export function uiConfirm(): void {
  void hapticTap('heavy');
}
