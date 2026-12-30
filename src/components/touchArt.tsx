/** Dibujos de los controles táctiles (SVG estáticos, sin estado). */

/** Base del joystick: aro translúcido con las cuatro direcciones, deja ver el juego. */
export function JoyBase() {
  return (
    <svg viewBox="0 0 128 128" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
      <circle cx="64" cy="64" r="61" fill="rgba(17,17,17,0.2)" stroke="rgba(17,17,17,0.3)" strokeWidth="5" />
      <circle cx="64" cy="64" r="61" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="2" />
      <g fill="rgba(255,255,255,0.7)">
        {[0, 90, 180, 270].map((deg) => (
          <path key={deg} d="M56 19 64 10 72 19Z" transform={`rotate(${deg} 64 64)`} />
        ))}
      </g>
    </svg>
  );
}

/** Palanca del joystick: disco claro con el centro hundido para el pulgar. */
export function JoyKnob() {
  return (
    <svg viewBox="0 0 64 64" className="joy-knob w-full h-full" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="rgba(255,255,255,0.5)" stroke="rgba(17,17,17,0.35)" strokeWidth="4" />
      <circle cx="32" cy="32" r="29" fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="1.5" />
      <circle cx="32" cy="32" r="17" fill="rgba(17,17,17,0.14)" stroke="rgba(255,255,255,0.65)" strokeWidth="1.5" />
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
