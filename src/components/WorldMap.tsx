import { memo, useState } from 'react';
import { CAUSEWAY, ISLAND, WORLD_BOUNDS, WORLD_ROADS, WORLD_VENUES, coastX, type WorldRegion } from '../game/engine/openWorldLayout';
import type { HudSnapshot, VenueTheme } from '../game/types';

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
}

const Terrain = memo(function Terrain({ roadWidth }: { roadWidth: number }) {
  return (
    <>
      <rect x={WORLD_BOUNDS.minX - 400} y={WORLD_BOUNDS.minZ - 400} width={WIDTH + 800} height={HEIGHT + 800} fill="#14506b" />
      <polygon points={COAST} fill="#5f7d4a" />
      <circle cx={ISLAND.x} cy={ISLAND.z} r={ISLAND.radius} fill="#7d8a52" />
      <line x1={CAUSEWAY.minX} y1={CAUSEWAY.z} x2={CAUSEWAY.maxX} y2={CAUSEWAY.z} stroke="#d8c48c" strokeWidth={CAUSEWAY.halfWidth * 2} />
      {WORLD_ROADS.map((road, i) => (
        <polyline key={i} points={road.map((p) => p.join(',')).join(' ')} fill="none" stroke="#d8c48c" strokeWidth={roadWidth} strokeLinejoin="round" />
      ))}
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

const Player = ({ world, size }: { world: WorldMapProps['world']; size: number }) => (
  <path
    d={`M0 ${-size} L${size * 0.75} ${size} L0 ${size * 0.45} L${-size * 0.75} ${size} Z`}
    transform={`translate(${world.x} ${world.z}) rotate(${((Math.PI - world.facing) * 180) / Math.PI})`}
    fill="#fff"
    stroke="#111"
    strokeWidth={size * 0.2}
  />
);

export function WorldMap({ world, onFastTravel }: WorldMapProps) {
  const [open, setOpen] = useState(false);
  const travel = (venue: VenueTheme) => {
    if (!world.visited.includes(venue)) return;
    onFastTravel(venue);
    setOpen(false);
  };

  return (
    <>
      <button type="button" className="hud-map pointer-events-auto overflow-hidden" onClick={() => setOpen(true)} aria-label="Abrir el mapa del Ecuador">
        <svg viewBox={`${world.x - 220} ${world.z - 220} 440 440`} className="w-full h-full">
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
          {world.chapaUnits?.map((c, i) => (
            <circle key={i} cx={c.x} cy={c.z} r={14} fill="#ef4444" stroke="#3b82f6" strokeWidth={5} />
          ))}
          <Player world={world} size={24} />
        </svg>
      </button>
      {open && (
        <div className="fixed inset-0 z-[60] pointer-events-auto flex gap-3 p-3 bg-slate-950/90" role="dialog" aria-label="Mapa del Ecuador">
          <svg viewBox={`${WORLD_BOUNDS.minX} ${WORLD_BOUNDS.minZ} ${WIDTH} ${HEIGHT}`} className="flex-1 min-w-0 h-full rounded-lg">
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
            <button type="button" onClick={() => setOpen(false)} className="floating-glass px-3 py-2 rounded-full text-sm font-black text-sky-300">
              Cerrar mapa
            </button>
            <p className="text-[11px] text-slate-300 px-1">
              Viaje rápido a lugares visitados ({world.visited.length}/{WORLD_VENUES.length})
            </p>
            {WORLD_VENUES.filter((v) => world.visited.includes(v.id)).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => travel(v.id)}
                className="floating-glass px-3 py-1.5 rounded-lg text-left text-[12px] font-bold"
                style={{ color: COLORS[v.region] }}
              >
                {v.name}
                {world.venueId === v.id && ' · aquí'}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
