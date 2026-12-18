// Textos de la pantalla de inicio.
// Regla: tono positivo y orgulloso del país. Sin críticas, burlas ni referencias a
// personas reales, gobiernos, instituciones o tragedias. Los datos deben ser verificables.

/** Frase bajo el título; se elige una al azar cada vez que se abre el juego. */
export const TITLE_TAGLINES: string[] = [
  'Recorre la historia del Ecuador, capítulo a capítulo.',
  'De la Costa a la Sierra, de la Amazonía a Galápagos.',
  'Hecho en Ecuador, con mucho cariño.',
  'Achachay… ¡empieza la aventura!',
  'Lugares, personajes y momentos que nos unen.',
];

/** Datos curiosos para la cinta inferior (todos verificables). */
export const FUN_FACTS: string[] = [
  'La línea equinoccial cruza el territorio ecuatoriano',
  'El Chimborazo es el punto más alejado del centro de la Tierra',
  'Quito y Galápagos estuvieron entre los primeros Patrimonios de la Humanidad (1978)',
  'Galápagos es Parque Nacional desde 1959',
  'Jefferson Pérez ganó la primera medalla olímpica del Ecuador en Atlanta 1996',
  'En 2001 Ecuador clasificó por primera vez a un Mundial de fútbol',
  'Richard Carapaz ganó el Giro de Italia en 2019',
  'Consejo: busca reliquias escondidas en cada capítulo',
];

export function pickTagline(): string {
  return TITLE_TAGLINES[Math.floor(Math.random() * TITLE_TAGLINES.length)];
}
