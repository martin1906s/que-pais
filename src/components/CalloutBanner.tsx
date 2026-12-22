import type { CSSProperties } from 'react';
import { readableOn } from './ui';

interface CalloutBannerProps {
  text: string;
  color: string;
  sfxLabel?: string;
}

const PAPER = '#fdf6e3';

/** Texto de la onomatopeya: rojo sobre amarillo (clásico de cómic), si no blanco o tinta. */
function burstTextColor(fill: string): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(fill);
  if (m) {
    const [r, g, b] = [m[1], m[2], m[3]].map((h) => parseInt(h, 16));
    if (r > 200 && g > 140 && b < 110) return '#d62828';
  }
  // Siempre clara: el contorno negro le da contraste sobre cualquier color.
  return '#ffffff';
}

/**
 * Separa «¡1830 · PALACIO DE CARONDELET!» en un antetítulo corto («1830») y el
 * titular. Quita los signos de exclamación de los extremos: el globo ya grita.
 */
function splitText(raw: string): { kicker: string | null; title: string } {
  const text = raw.trim().replace(/^¡\s*/, '').replace(/\s*!$/, '');
  const parts = text.split(' · ');
  if (parts.length > 1 && parts[0].length <= 12) {
    return { kicker: parts[0], title: parts.slice(1).join(' · ') };
  }
  return { kicker: null, title: text };
}

/**
 * Viñeta de acción: la onomatopeya va en una explosión de cómic montada sobre la
 * esquina de un recuadro tipo póster. El tamaño del titular baja si el texto es largo.
 * Entra con un golpe y se desvanece sola (dura lo mismo que el aviso del motor).
 */
export function CalloutBanner({ text, color, sfxLabel }: CalloutBannerProps) {
  const { kicker, title } = splitText(text);
  const size = title.length > 34 ? 'is-long' : title.length > 20 ? 'is-mid' : '';
  const style = {
    '--callout-color': color,
    '--callout-kicker': readableOn(color, PAPER),
    '--burst-text': burstTextColor(color),
  } as CSSProperties;

  return (
    <div className={`callout ${sfxLabel ? 'has-sfx' : ''}`} style={style} role="status">
      {sfxLabel && (
        <span className="callout-burst" aria-hidden="true">
          <span className="callout-burst-text">{sfxLabel}</span>
        </span>
      )}
      <div className="callout-box">
        {kicker && <span className="callout-kicker">{kicker}</span>}
        <span className={`callout-title ${size}`}>{title}</span>
      </div>
    </div>
  );
}
