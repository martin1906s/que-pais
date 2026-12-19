// Utilidades de color para garantizar texto legible.

type Rgb = [number, number, number];

function parseHex(hex: string): Rgb | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
}

/** Luminancia relativa según WCAG 2.x. */
function luminance([r, g, b]: Rgb): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(a: string, b: string): number {
  const ra = parseHex(a);
  const rb = parseHex(b);
  if (!ra || !rb) return 1;
  const [hi, lo] = [luminance(ra), luminance(rb)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Devuelve el mismo tono, oscurecido lo justo para leerse sobre `background`
 * (contraste mínimo `minRatio`, 4.5:1 por defecto). Si ya se lee bien, no lo cambia.
 */
export function readableOn(color: string, background: string, minRatio = 4.5): string {
  const rgb = parseHex(color);
  if (!rgb) return color;
  for (let t = 0; t <= 1.0001; t += 0.05) {
    const mixed: Rgb = [rgb[0] * (1 - t), rgb[1] * (1 - t), rgb[2] * (1 - t)];
    const hex = toHex(mixed);
    if (contrastRatio(hex, background) >= minRatio) return hex;
  }
  return '#111111';
}
