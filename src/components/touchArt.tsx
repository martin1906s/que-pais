/** Dibujos de los controles táctiles (SVG estáticos, sin estado). */

/** Base del joystick: brújula de la Mitad del Mundo con la línea ecuatorial. */
export function CompassBase() {
  return (
    <svg viewBox="0 0 128 128" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
      <circle cx="64" cy="64" r="61" fill="rgba(17,17,17,0.55)" stroke="#111" strokeWidth="4" />
      <circle cx="64" cy="64" r="57" fill="none" stroke="#fdf6e3" strokeWidth="3" />
      <circle cx="64" cy="64" r="47" fill="none" stroke="#ffd100" strokeWidth="2" strokeDasharray="2 7.8" strokeLinecap="round" />
      {/* Línea ecuatorial */}
      <path d="M10 64H118" stroke="#e31d1c" strokeWidth="3" strokeDasharray="8 5" opacity="0.85" />
      {[
        ['N', 64, 19],
        ['S', 64, 117],
        ['O', 14, 68],
        ['E', 114, 68],
      ].map(([letter, x, y]) => (
        <text
          key={letter}
          x={x}
          y={y}
          textAnchor="middle"
          fontSize="13"
          fontWeight="900"
          fill="#fdf6e3"
          stroke="#111"
          strokeWidth="3.5"
          paintOrder="stroke"
          fontFamily="Anton, Impact, sans-serif"
        >
          {letter}
        </text>
      ))}
    </svg>
  );
}

/** Perilla del joystick: sol de oro (como el Inti de los altares quiteños). */
export function SunKnob() {
  return (
    <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
      <g fill="#ffd100" stroke="#111" strokeWidth="2.5" strokeLinejoin="round">
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M27 11 32 1 37 11Z" transform={`rotate(${i * 30} 32 32)`} />
        ))}
        <circle cx="32" cy="32" r="22" />
      </g>
      <circle cx="32" cy="32" r="17" fill="#f5a800" stroke="#111" strokeWidth="1.5" />
      <g fill="none" stroke="#111" strokeWidth="2.4" strokeLinecap="round">
        <path d="M23 27q3-3 6 0M35 27q3-3 6 0" />
        <path d="M24 37q8 8 16 0" />
      </g>
      <circle cx="26" cy="30" r="1.8" fill="#111" />
      <circle cx="38" cy="30" r="1.8" fill="#111" />
    </svg>
  );
}

/** Volante con forro de tela andina (franjas de colores). */
export function SteeringArt() {
  const stripes = ['#e31d1c', '#ffd100', '#1f9d55', '#034ea2', '#f97316', '#c2185b'];
  const circumference = 2 * Math.PI * 46;
  const seg = circumference / 24;
  return (
    <svg viewBox="0 0 110 110" className="w-full h-full" aria-hidden="true">
      <circle cx="55" cy="55" r="46" fill="none" stroke="#111" strokeWidth="17" />
      {stripes.map((color, i) => (
        <circle
          key={color}
          cx="55"
          cy="55"
          r="46"
          fill="none"
          stroke={color}
          strokeWidth="11"
          strokeDasharray={`${seg} ${seg * (stripes.length - 1)}`}
          strokeDashoffset={-i * seg}
        />
      ))}
      {/* Marca de "arriba" */}
      <rect x="51" y="1" width="8" height="17" rx="3" fill="#fdf6e3" stroke="#111" strokeWidth="2" />
      <path d="M14 55h82M55 55v40" stroke="#111" strokeWidth="11" strokeLinecap="round" />
      <path d="M14 55h82M55 55v40" stroke="#3a3a3a" strokeWidth="6" strokeLinecap="round" />
      <circle cx="55" cy="55" r="15" fill="#ffd100" stroke="#111" strokeWidth="3" />
      <path d="M45 55h20" stroke="#034ea2" strokeWidth="4" />
      <path d="M45.5 59.5h19" stroke="#e31d1c" strokeWidth="3" />
    </svg>
  );
}

/** Manubrio de bici y moto, con borlas tricolor. */
export function HandlebarArt() {
  return (
    <svg viewBox="0 0 100 100" className="w-full h-full" aria-hidden="true">
      <circle cx="50" cy="50" r="46" fill="rgba(17,17,17,0.45)" stroke="#111" strokeWidth="3" />
      <path d="M10 48 Q30 32 50 42 Q70 32 90 48" fill="none" stroke="#111" strokeWidth="13" strokeLinecap="round" />
      <path d="M10 48 Q30 32 50 42 Q70 32 90 48" fill="none" stroke="#cbd5e1" strokeWidth="7" strokeLinecap="round" />
      <path d="M10 48 24 40M90 48 76 40" stroke="#e31d1c" strokeWidth="11" strokeLinecap="round" />
      <path d="M11 52v13M17 50v12" stroke="#ffd100" strokeWidth="3" strokeLinecap="round" />
      <path d="M89 52v13M83 50v12" stroke="#034ea2" strokeWidth="3" strokeLinecap="round" />
      <circle cx="50" cy="45" r="11" fill="#fdf6e3" stroke="#111" strokeWidth="3" />
      <path d="M50 45l6-5" stroke="#e31d1c" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
