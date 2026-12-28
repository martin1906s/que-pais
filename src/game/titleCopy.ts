// Textos de la pantalla de inicio (cargados desde /content/i18n/es-EC.json).
// Regla: tono positivo y orgulloso del país. Sin críticas, burlas ni referencias a
// personas reales, gobiernos, instituciones o tragedias. Los datos deben ser verificables.
import esEC from '../../content/i18n/es-EC.json';

/** Frase bajo el título; se elige una al azar cada vez que se abre el juego. */
export const TITLE_TAGLINES: string[] = esEC.titleTaglines;

/** Datos curiosos para la cinta inferior (todos verificables). */
export const FUN_FACTS: string[] = esEC.funFacts;

export function pickTagline(): string {
  return TITLE_TAGLINES[Math.floor(Math.random() * TITLE_TAGLINES.length)];
}
