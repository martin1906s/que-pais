import type { VenueTheme } from '../game/types';

interface StampArtworkProps {
  venue: VenueTheme;
  yearLabel: string;
  className?: string;
}

/**
 * Ilustraciones vectoriales únicas estilo estampilla postal vintage para los 28 hitos del Ecuador
 * (escenarios, arquitectura, naturaleza y cultura — SIN retratos de personajes).
 */
export function StampArtwork({ venue, yearLabel, className = 'w-full h-full' }: StampArtworkProps) {
  const palette: Record<VenueTheme, [string, string, string]> = {
    carondelet: ['#1e3a8a', '#f59e0b', '#fef3c7'],
    gradas_garcia_moreno: ['#312e81', '#dc2626', '#fde68a'],
    chimbacalle_tren: ['#7c2d12', '#f97316', '#fef08a'],
    cruces_guayaquil_1922: ['#1e293b', '#38bdf8', '#e2e8f0'],
    taller_guayasamin_1950: ['#2e1065', '#c2592b', '#fde68a'],
    galapagos_tortugas: ['#0369a1', '#22c55e', '#fef08a'],
    lago_agrio: ['#064e3b', '#10b981', '#facc15'],
    basilica_quito: ['#1e1b4b', '#818cf8', '#fde047'],
    panecillo_quito: ['#1d4ed8', '#38bdf8', '#f8fafc'],
    mitad_del_mundo: ['#7c2d12', '#eab308', '#fef3c7'],
    laguna_yambo_avc: ['#1e293b', '#0ea5e9', '#bae6fd'],
    atlanta_1996: ['#14532d', '#facc15', '#ffffff'],
    malecon_abdala: ['#0c4a6e', '#f43f5e', '#fef08a'],
    feriado_bancario: ['#3f3f46', '#ef4444', '#fde047'],
    catedral_cuenca: ['#1e3a8a', '#38bdf8', '#fef3c7'],
    estadio_atahualpa_2001: ['#14532d', '#facc15', '#1d4ed8'],
    las_penas_guayaquil: ['#0284c7', '#f43f5e', '#facc15'],
    pillaro_diablada: ['#450a0a', '#ef4444', '#facc15'],
    hospital_30s: ['#431407', '#fb923c', '#f8fafc'],
    laguna_quilotoa: ['#0f766e', '#2dd4bf', '#fef3c7'],
    casa_del_arbol_banos: ['#14532d', '#4ade80', '#e0f2fe'],
    mataje_frontera: ['#064e3b', '#34d399', '#fef08a'],
    giro_carapaz_2019: ['#831843', '#ec4899', '#fef08a'],
    arbolito_paro: ['#1e293b', '#f59e0b', '#dc2626'],
    escuela_policia: ['#1e1b4b', '#a855f7', '#fef08a'],
    tc_television: ['#0f172a', '#ef4444', '#38bdf8'],
    quitofest_bicentenario: ['#18181b', '#f43f5e', '#facc15'],
    malvinas_guayaquil: ['#0c4a6e', '#38bdf8', '#fde047'],
    cancha_ecuavoley: ['#7c2d12', '#facc15', '#38bdf8'],
    bajada_coches_quito: ['#1e293b', '#dc2626', '#facc15'],
  };

  const [bg1, bg2, accent] = palette[venue] ?? ['#1e3a8a', '#f59e0b', '#fef3c7'];
  const gradId = `st_${venue}`;

  const renderMotif = () => {
    switch (venue) {
      case 'taller_guayasamin_1950':
        return (
          <>
            {/* Vasija de barro estilizada + pincel y media luna */}
            <circle cx="96" cy="22" r="10" fill={accent} opacity="0.85" />
            <ellipse cx="60" cy="64" rx="24" ry="26" fill="#c2592b" stroke={accent} strokeWidth="2.5" />
            <rect x="46" y="32" width="28" height="10" rx="3" fill="#9a3412" stroke={accent} strokeWidth="2" />
            <path d="M44 64 Q60 52 76 64 Q60 76 44 64 Z" fill={accent} opacity="0.85" />
          </>
        );
      case 'estadio_atahualpa_2001':
        return (
          <>
            {/* Arco del Atahualpa + balón 2001 + gradas */}
            <rect x="18" y="64" width="84" height="28" fill="#16a34a" />
            <path d="M32 68 L32 40 L88 40 L88 68" fill="none" stroke="#ffffff" strokeWidth="3.5" />
            <circle cx="60" cy="54" r="11" fill="#ffffff" stroke="#0f172a" strokeWidth="2" />
            <polygon points="60,46 66,51 64,58 56,58 54,51" fill="#0f172a" />
          </>
        );
      case 'pillaro_diablada':
        return (
          <>
            {/* Máscara ceremonial de Diablo de Píllaro con cuernos dorados */}
            <path d="M34 38 Q22 14 42 22 L46 38 Z" fill={accent} />
            <path d="M86 38 Q98 14 78 22 L74 38 Z" fill={accent} />
            <ellipse cx="60" cy="56" rx="22" ry="24" fill="#dc2626" stroke={accent} strokeWidth="2.5" />
            <circle cx="51" cy="52" r="4.5" fill={accent} />
            <circle cx="69" cy="52" r="4.5" fill={accent} />
            <rect x="48" y="65" width="24" height="6" rx="2" fill="#ffffff" />
          </>
        );
      case 'galapagos_tortugas':
        return (
          <>
            {/* Isla volcánica + tortuga gigante de Galápagos */}
            <rect x="0" y="66" width="120" height="30" fill="#0284c7" />
            <path d="M26 66 C26 42 86 42 86 66 Z" fill="#4d7c0f" stroke={accent} strokeWidth="2" />
            <circle cx="94" cy="58" r="7" fill="#65a30d" />
            <circle cx="24" cy="24" r="11" fill={accent} />
          </>
        );
      case 'chimbacalle_tren':
        return (
          <>
            {/* Locomotora a vapor del Tren Transandino */}
            <circle cx="38" cy="28" r="8" fill="#ffffff" opacity="0.6" />
            <circle cx="52" cy="20" r="10" fill="#ffffff" opacity="0.45" />
            <rect x="24" y="46" width="66" height="24" rx="4" fill="#1e293b" stroke={accent} strokeWidth="2" />
            <rect x="30" y="34" width="10" height="14" fill="#dc2626" />
            <rect x="66" y="36" width="22" height="14" fill="#b91c1c" />
            <circle cx="38" cy="74" r="8" fill={accent} stroke="#0f172a" strokeWidth="2" />
            <circle cx="60" cy="74" r="8" fill={accent} stroke="#0f172a" strokeWidth="2" />
            <circle cx="80" cy="74" r="8" fill={accent} stroke="#0f172a" strokeWidth="2" />
          </>
        );
      case 'basilica_quito':
        return (
          <>
            {/* Torres neogóticas gemelas y rosetón de la Basílica */}
            <rect x="30" y="38" width="16" height="46" fill="#cbd5e1" />
            <polygon points="30,38 38,14 46,38" fill="#94a3b8" />
            <rect x="74" y="38" width="16" height="46" fill="#cbd5e1" />
            <polygon points="74,38 82,14 90,38" fill="#94a3b8" />
            <rect x="46" y="50" width="28" height="34" fill="#e2e8f0" />
            <circle cx="60" cy="62" r="8" fill={accent} stroke="#1e1b4b" strokeWidth="2" />
          </>
        );
      case 'panecillo_quito':
        return (
          <>
            {/* Loma de El Panecillo + silueta de la Virgen Alada */}
            <path d="M10 88 Q60 44 110 88 Z" fill="#15803d" />
            <polygon points="56,56 64,56 62,32 58,32" fill="#f8fafc" />
            <path d="M58 38 L38 26 L56 44 Z" fill="#e2e8f0" />
            <path d="M62 38 L82 26 L64 44 Z" fill="#e2e8f0" />
            <circle cx="60" cy="27" r="4.5" fill="#f8fafc" />
          </>
        );
      case 'mitad_del_mundo':
        return (
          <>
            {/* Monumento piramidal + globo terrestre + línea ecuatorial 0° */}
            <polygon points="36,84 48,30 72,30 84,84" fill="#d6d3d1" stroke="#44403c" strokeWidth="2" />
            <circle cx="60" cy="22" r="10" fill={accent} stroke="#78350f" strokeWidth="2" />
            <line x1="12" y1="84" x2="108" y2="84" stroke="#ef4444" strokeWidth="4" />
          </>
        );
      case 'catedral_cuenca':
        return (
          <>
            {/* Tres icónicas cúpulas celestes de la Catedral de Cuenca */}
            <rect x="22" y="54" width="76" height="32" fill="#b45309" />
            <path d="M26 54 A14 16 0 0 1 54 54 Z" fill="#38bdf8" stroke="#ffffff" strokeWidth="2" />
            <path d="M46 54 A16 20 0 0 1 78 54 Z" fill="#0284c7" stroke="#ffffff" strokeWidth="2" />
            <path d="M68 54 A14 16 0 0 1 96 54 Z" fill="#38bdf8" stroke="#ffffff" strokeWidth="2" />
          </>
        );
      case 'laguna_quilotoa':
        return (
          <>
            {/* Cráter andino y laguna turquesa del Quilotoa */}
            <polygon points="8,76 34,30 60,46 86,28 112,76" fill="#57534e" />
            <ellipse cx="60" cy="70" rx="38" ry="14" fill="#14b8a6" stroke={accent} strokeWidth="2" />
          </>
        );
      case 'casa_del_arbol_banos':
        return (
          <>
            {/* Volcán Tungurahua + Casa del Árbol + Columpio */}
            <polygon points="10,84 44,24 78,84" fill="#475569" />
            <polygon points="35,40 44,24 53,40" fill="#ffffff" />
            <rect x="82" y="42" width="16" height="14" fill="#92400e" />
            <polygon points="79,42 90,30 101,42" fill="#dc2626" />
            <line x1="82" y1="52" x2="66" y2="74" stroke={accent} strokeWidth="2" />
          </>
        );
      case 'las_penas_guayaquil':
        return (
          <>
            {/* Casas de colores + Faro celeste y blanco del Cerro Santa Ana */}
            <rect x="16" y="56" width="22" height="28" fill="#f43f5e" />
            <rect x="82" y="56" width="22" height="28" fill="#facc15" />
            <rect x="50" y="24" width="20" height="60" fill="#ffffff" stroke="#0284c7" strokeWidth="2" />
            <rect x="50" y="44" width="20" height="12" fill="#0284c7" />
            <polygon points="48,24 60,12 72,24" fill="#0284c7" />
          </>
        );
      case 'giro_carapaz_2019':
      case 'atlanta_1996':
        return (
          <>
            {/* Medalla de oro / Maglia Rosa y montaña andina */}
            <polygon points="10,84 45,36 78,84" fill="#334155" opacity="0.65" />
            <circle cx="60" cy="52" r="20" fill={accent} stroke="#ffffff" strokeWidth="3" />
            <polygon points="60,38 64,48 74,48 66,54 69,64 60,58 51,64 54,54 46,48 56,48" fill={bg2} />
          </>
        );
      default:
        return (
          <>
            {/* Fachada colonial tricolor de Carondelet / plaza histórica */}
            <rect x="18" y="42" width="84" height="42" fill="#fef3c7" stroke="#0f172a" strokeWidth="2" />
            <rect x="14" y="34" width="92" height="10" fill={bg2} />
            <rect x="30" y="56" width="12" height="20" rx="6" fill={bg1} />
            <rect x="54" y="56" width="12" height="20" rx="6" fill={bg1} />
            <rect x="78" y="56" width="12" height="20" rx="6" fill={bg1} />
            <rect x="54" y="16" width="14" height="4" fill="#facc15" />
            <rect x="54" y="20" width="14" height="3" fill="#1d4ed8" />
            <rect x="54" y="23" width="14" height="3" fill="#dc2626" />
          </>
        );
    }
  };

  return (
    <svg viewBox="0 0 120 96" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={bg1} />
          <stop offset="100%" stopColor={bg2} />
        </linearGradient>
      </defs>
      <rect width="120" height="96" rx="6" fill={`url(#${gradId})`} />
      {renderMotif()}
      {/* Borde dentado de estampilla postal */}
      <rect x="4" y="4" width="112" height="88" rx="4" fill="none" stroke="#fef3c7" strokeWidth="1.8" strokeDasharray="4 3" opacity="0.85" />
      <text x="108" y="18" textAnchor="end" fill="#ffffff" fontSize="9" fontWeight="900" opacity="0.9">
        {yearLabel.slice(0, 6)}
      </text>
    </svg>
  );
}
