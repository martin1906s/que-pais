import { memo, useState } from 'react';
import { createPortal } from 'react-dom';
import { CAUSEWAY, ISLAND, WORLD_BOUNDS, WORLD_ROADS, WORLD_VENUES, coastX, type WorldRegion } from '../game/engine/openWorldLayout';
import { METRO_STATIONS, TROLE_STOPS } from '../game/engine/openWorldTransit';
import { TECNICAR_GARAGE_POS } from '../game/engine/openWorldExtras';
import type { HudSnapshot, VenueTheme } from '../game/types';
import { useLongPress } from './ui/useLongPress';

const COLORS: Record<WorldRegion, string> = {
  sierra: '#f4c430',
  costa: '#38bdf8',
  amazonia: '#4ade80',
  galapagos: '#fb923c',
};

const COAST = (() => {
  const points: string[] = [];
  for (let z = WORLD_BOUNDS.minZ; z <= WORLD_BOUNDS.maxZ; z += 50) points.push(`${coastX(z)},${z}`);
  return `${points.join(' ')} ${WORLD_BOUNDS.maxX},${WORLD_BOUNDS.maxZ} ${WORLD_BOUNDS.maxX},${WORLD_BOUNDS.minZ}`;
})();

const WIDTH = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX;
const HEIGHT = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ;

interface WorldMapProps {
  world: NonNullable<HudSnapshot['openWorld']>;
  onFastTravel: (venue: VenueTheme) => void;
  /** Mantener presionado el mapa (un toque lo abre). */
  onHold: () => void;
}

const Terrain = memo(function Terrain({ roadWidth }: { roadWidth: number }) {
  return (
    <>
      <rect x={WORLD_BOUNDS.minX - 400} y={WORLD_BOUNDS.minZ - 400} width={WIDTH + 800} height={HEIGHT + 800} fill="#14506b" />
      <polygon points={COAST} fill="#5f7d4a" />
      <circle cx={ISLAND.x} cy={ISLAND.z} r={ISLAND.radius} fill="#7d8a52" />
      <line x1={CAUSEWAY.minX} y1={CAUSEWAY.z} x2={CAUSEWAY.maxX} y2={CAUSEWAY.z} stroke="#d8c48c" strokeWidth={CAUSEWAY.halfWidth * 2} />
      {WORLD_ROADS.map((road, i) => (
        <polyline key={i} points={road.map((p) => p.join(',')).join(' ')} fill="none" stroke="#94a3b8" strokeWidth={roadWidth + 4} strokeLinejoin="round" />
      ))}
      {WORLD_ROADS.map((road, i) => (
        <polyline key={`r-${i}`} points={road.map((p) => p.join(',')).join(' ')} fill="none" stroke="#e2d5b3" strokeWidth={roadWidth} strokeLinejoin="round" />
      ))}
      {/* Urban building footprints & iconic structures on minimap */}
      {WORLD_VENUES.map((v) => (
        <g key={`bldg-${v.id}`}>
          <rect
            x={v.x - Math.max(18, v.halfX * 0.45)}
            y={v.z - Math.max(14, Math.abs(v.zMin) * 0.35)}
            width={Math.max(36, v.halfX * 0.9)}
            height={Math.max(28, Math.abs(v.zMin) * 0.55)}
            rx={6}
            fill="#334155"
            fillOpacity={0.72}
            stroke="#0f172a"
            strokeWidth={3}
          />
          {/* Neighboring city house blocks beside each settlement */}
          <rect x={v.x + v.halfX * 0.55} y={v.z - 12} width={16} height={14} rx={2} fill="#475569" stroke="#0f172a" strokeWidth={2} />
          <rect x={v.x - v.halfX * 0.55 - 16} y={v.z + 6} width={16} height={14} rx={2} fill="#475569" stroke="#0f172a" strokeWidth={2} />
        </g>
      ))}
      {/* Subterranean Metro de Quito Line 1 trace & stations */}
      <polyline
        points={METRO_STATIONS.map((s) => `${s.x},${s.z}`).join(' ')}
        fill="none"
        stroke="#dc2626"
        strokeWidth={5}
        strokeDasharray="10 6"
      />
      {METRO_STATIONS.map((s) => (
        <circle key={s.id} cx={s.x} cy={s.z} r={9} fill="#1d4ed8" stroke="#f8fafc" strokeWidth={3} />
      ))}
      {/* Trolebús de Quito corridor & stops (emerald green) */}
      <polyline
        points={TROLE_STOPS.map((s) => `${s.x},${s.z}`).join(' ')}
        fill="none"
        stroke="#10b981"
        strokeWidth={4}
        strokeDasharray="6 6"
      />
      {TROLE_STOPS.map((s, idx) => (
        <rect
          key={`trole-${idx}`}
          x={s.x - 7}
          y={s.z - 7}
          width={14}
          height={14}
          rx={3}
          fill="#059669"
          stroke="#f8fafc"
          strokeWidth={2.5}
        />
      ))}
      {/* TecniCar 593 Garage marker */}
      <rect
        x={TECNICAR_GARAGE_POS.x - 10}
        y={TECNICAR_GARAGE_POS.z - 10}
        width={20}
        height={20}
        rx={4}
        fill="#0ea5e9"
        stroke="#fff"
        strokeWidth={3}
      />
    </>
  );
});

const Dots = memo(function Dots() {
  return (
    <>
      {WORLD_VENUES.map((v) => (
        <circle key={v.id} cx={v.x} cy={v.z} r={15} fill={COLORS[v.region]} stroke="#111" strokeWidth={4} />
      ))}
    </>
  );
});

const Player = ({ world, size, fixedUp = false }: { world: WorldMapProps['world']; size: number; fixedUp?: boolean }) => (
  <path
    d={`M0 ${-size} L${size * 0.75} ${size} L0 ${size * 0.45} L${-size * 0.75} ${size} Z`}
    transform={
      fixedUp
        ? `translate(${world.x} ${world.z})`
        : `translate(${world.x} ${world.z}) rotate(${((Math.PI - world.facing) * 180) / Math.PI})`
    }
    fill="#fff"
    stroke="#111"
    strokeWidth={size * 0.2}
  />
);

export function WorldMap({ world, onFastTravel, onHold }: WorldMapProps) {
  const [open, setOpen] = useState(false);
  const press = useLongPress(() => setOpen(true), onHold);
  const travel = (venue: VenueTheme) => {
    if (!world.visited.includes(venue)) return;
    onFastTravel(venue);
    setOpen(false);
  };

  return (
    <>
      <button type="button" className="hud-map pointer-events-auto overflow-hidden" {...press} aria-label="Abrir el mapa del Ecuador. Mantén presionado para ver estadísticas">
        <svg viewBox={`${world.x - 220} ${world.z - 220} 440 440`} className="w-full h-full">
          {/* Heading-up GTA minimap: the map rotates with the player while the pointer stays fixed pointing UP */}
          <g transform={`rotate(${((world.facing - Math.PI) * 180) / Math.PI} ${world.x} ${world.z})`}>
            <Terrain roadWidth={10} />
            <Dots />
            {world.gigTarget && (
              <>
                <line
                  x1={world.x}
                  y1={world.z}
                  x2={world.gigTarget.x}
                  y2={world.gigTarget.z}
                  stroke="#10b981"
                  strokeWidth={7}
                  strokeDasharray="16 10"
                />
                <circle cx={world.gigTarget.x} cy={world.gigTarget.z} r={20} fill="#10b981" stroke="#fff" strokeWidth={5} />
              </>
            )}
            {world.chapaUnits?.map((c, i) => {
              const yaw = c.yaw ?? 0;
              const spread = 0.85;
              const len = 34;
              const x1 = c.x + Math.sin(yaw - spread) * len;
              const z1 = c.z + Math.cos(yaw - spread) * len;
              const x2 = c.x + Math.sin(yaw + spread) * len;
              const z2 = c.z + Math.cos(yaw + spread) * len;
              return (
                <g key={i}>
                  <polygon
                    points={`${c.x},${c.z} ${x1},${z1} ${x2},${z2}`}
                    fill={c.searching ? '#f59e0b' : '#ef4444'}
                    fillOpacity={0.32}
                  />
                  <circle cx={c.x} cy={c.z} r={11} fill={c.searching ? '#f59e0b' : '#ef4444'} stroke="#3b82f6" strokeWidth={4} />
                </g>
              );
            })}
          </g>
          <Player world={world} size={24} fixedUp />
        </svg>
      </button>
      {open && createPortal(
        <div className="modal-backdrop fixed inset-0 z-[60] pointer-events-auto flex gap-3 p-3 bg-black/90 safe-hud" role="dialog" aria-label="Mapa del Ecuador">
          <svg viewBox={`${WORLD_BOUNDS.minX} ${WORLD_BOUNDS.minZ} ${WIDTH} ${HEIGHT}`} className="flex-1 min-w-0 h-full rounded-[10px] border-2 border-white/85 shadow-[3px_3px_0_rgba(0,0,0,0.9)] bg-[#0f1a12]">
            <Terrain roadWidth={12} />
            {WORLD_VENUES.map((v) => {
              const seen = world.visited.includes(v.id);
              return (
                <g key={v.id} onClick={() => travel(v.id)} className={seen ? 'cursor-pointer' : undefined}>
                  <circle cx={v.x} cy={v.z} r={26} fill={seen ? COLORS[v.region] : '#475569'} stroke="#111" strokeWidth={7} />
                  <title>{v.name}</title>
                </g>
              );
            })}
            <Player world={world} size={40} />
            {[
              ['ESMERALDAS', -640, -780],
              ['QUITO', 260, -100],
              ['GUAYAQUIL', -640, 780],
              ['CUENCA', 130, 1260],
              ['AMAZONÍA', 640, -200],
              ['GALÁPAGOS', -1450, 110],
              ['BAÑOS', 340, 940],
              ['QUILOTOA', -230, 560],
              ['MITAD DEL MUNDO', 280, -600],
            ].map(([label, x, z]) => (
              <text key={label} x={x} y={z} fill="#fff" stroke="#111" strokeWidth={10} paintOrder="stroke" fontSize={58} fontWeight={800} textAnchor="middle">
                {label}
              </text>
            ))}
          </svg>
          <div className="w-52 flex flex-col gap-1.5 overflow-y-auto">
            <button type="button" onClick={() => setOpen(false)} className="poster-btn poster-btn-paper h-11 px-3 text-[16px] shrink-0" autoFocus>
              Cerrar mapa
            </button>
            <p className="text-[12px] text-white/75 px-1 font-semibold">
              Viaje rápido a lugares visitados ({world.visited.length}/{WORLD_VENUES.length})
            </p>
            {WORLD_VENUES.filter((v) => world.visited.includes(v.id)).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => travel(v.id)}
                className="poster-panel shrink-0 min-h-10 px-3 py-1.5 text-left text-[13px] font-bold border-l-[6px] active:translate-x-[2px] active:translate-y-[2px]"
                style={{ borderLeftColor: COLORS[v.region] }}
              >
                {v.name}
                {world.venueId === v.id && ' · aquí'}
              </button>
            ))}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
