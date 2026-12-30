import {
  Bike,
  Bus,
  Camera,
  Car,
  Flag,
  Flame,
  Footprints,
  Gauge,
  Package,
  Plane,
  Ship,
  Truck,
  type LucideIcon,
} from 'lucide-react';
import { STREET_RACES, type StreetRaceDef } from '../../game/engine/openWorldExtras';
import { triggerPhoneHaptic, type GtaVehicleChoice, type StreetGigKind } from './phoneShared';

const VEHICLE_OPTIONS: ReadonlyArray<[GtaVehicleChoice, LucideIcon, string, string]> = [
  ['taxi', Car, 'Taxi Amarillo', 'Rápido en ciudad y carretera'],
  ['pickup', Truck, 'Camioneta 4x4', 'Ideal para Sierra y Amazonía'],
  ['bus', Bus, 'Bus Interprovincial', 'Clásico de cooperativa'],
  ['helicopter', Plane, 'Helicóptero Tricolor', 'Vuela sobre todo Ecuador + Poncho-Ala'],
  ['boat', Ship, 'Lancha Rápida', 'Navega por el Guayas y Galápagos'],
  ['moto', Gauge, 'Moto Urbana', 'Ágil para escapar del tráfico'],
  ['bike', Bike, 'Bicicleta de Ruta', 'Al estilo Richard Carapaz'],
  ['kart', Flag, 'Coche de Madera', 'Leyenda de las bajadas de Quito'],
  ['foot', Footprints, 'Bajarse a pie', 'Caminar y conversar'],
];

const PAINT_OPTIONS = [0xfacc15, 0x0ea5e9, 0xef4444, 0x10b981, 0xa855f7] as const;

const NEON_OPTIONS: ReadonlyArray<[string, number | null]> = [
  ['Azul', 0x38bdf8],
  ['Rosa', 0xec4899],
  ['Verde', 0x22c55e],
  ['Off', null],
];

const GIG_OPTIONS: ReadonlyArray<{
  kind: StreetGigKind;
  icon: LucideIcon;
  title: string;
  desc: string;
  cardClass: string;
  titleClass: string;
}> = [
  {
    kind: 'taxi',
    icon: Car,
    title: 'Carrera de Taxi (+$45)',
    desc: 'Lleva a un pasajero hasta el destino marcado.',
    cardClass: 'bg-amber-500/15 border-amber-400/40 hover:bg-amber-500/25',
    titleClass: 'text-amber-200',
  },
  {
    kind: 'delivery',
    icon: Package,
    title: 'Delivery de Encebollado (+$35)',
    desc: 'Entrega el pedido en el punto indicado.',
    cardClass: 'bg-emerald-500/15 border-emerald-400/40 hover:bg-emerald-500/25',
    titleClass: 'text-emerald-200',
  },
  {
    kind: 'race',
    icon: Flag,
    title: 'Pique Callejero (+$65)',
    desc: 'Sigue la baliza GPS hasta la meta.',
    cardClass: 'bg-orange-500/15 border-orange-400/40 hover:bg-orange-500/25',
    titleClass: 'text-orange-200',
  },
  {
    kind: 'bus_route',
    icon: Bus,
    title: 'Ruta de Bus (+$75)',
    desc: 'Recoge pasajeros en 2 paradas consecutivas.',
    cardClass: 'bg-sky-500/15 border-sky-400/40 hover:bg-sky-500/25',
    titleClass: 'text-sky-200',
  },
  {
    kind: 'photo_quest',
    icon: Camera,
    title: 'Reto Fotográfico (+$50)',
    desc: 'Llega al punto GPS y toma una postal.',
    cardClass: 'bg-fuchsia-500/15 border-fuchsia-400/40 hover:bg-fuchsia-500/25',
    titleClass: 'text-fuchsia-200',
  },
];

interface PhoneCarsAppProps {
  currentVehicle?: string;
  onSelectVehicle: (vehicle: GtaVehicleChoice) => void;
  onClose: () => void;
}

export function PhoneCarsApp({ currentVehicle, onSelectVehicle, onClose }: PhoneCarsAppProps) {
  return (
    <div className="space-y-1.5">
      {VEHICLE_OPTIONS.map(([id, Icon, title, sub]) => (
        <button
          key={id}
          type="button"
          onClick={() => {
            triggerPhoneHaptic(10);
            onSelectVehicle(id);
            onClose();
          }}
          className={`w-full text-left px-3 py-2 rounded-xl border transition flex items-center gap-2.5 ${
            currentVehicle === id
              ? 'bg-amber-400/25 border-amber-300'
              : 'bg-white/[0.06] border-white/10 hover:bg-white/15'
          }`}
        >
          <Icon className="w-4 h-4 text-amber-300 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-white">{title}</div>
            <div className="text-[10px] text-white/65">{sub}</div>
          </div>
        </button>
      ))}
    </div>
  );
}

interface PhoneTuningAppProps {
  onTuneVehicle?: (patch: { paintHex?: number; neonHex?: number | null; spoiler?: boolean }) => void;
}

export function PhoneTuningApp({ onTuneVehicle }: PhoneTuningAppProps) {
  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-white/[0.06] border border-white/10 p-2.5 space-y-2">
        <div className="text-[10px] uppercase tracking-wider text-cyan-300 font-bold">Pintura Metálica</div>
        <div className="grid grid-cols-5 gap-2">
          {PAINT_OPTIONS.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => {
                triggerPhoneHaptic(10);
                onTuneVehicle?.({ paintHex: hex });
              }}
              className="h-9 rounded-xl border-2 border-white/35 hover:scale-105 active:scale-95 transition-transform shadow-inner"
              style={{ backgroundColor: `#${hex.toString(16).padStart(6, '0')}` }}
              aria-label="Cambiar pintura"
            />
          ))}
        </div>
      </div>

      <div className="rounded-xl bg-white/[0.06] border border-white/10 p-2.5 space-y-2">
        <div className="text-[10px] uppercase tracking-wider text-cyan-300 font-bold">
          Luces Neón Bajo el Chasis
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {NEON_OPTIONS.map(([label, hex]) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                triggerPhoneHaptic(10);
                onTuneVehicle?.({ neonHex: hex });
              }}
              className="py-2 rounded-xl bg-white/10 border border-white/15 hover:bg-white/20 active:scale-95 text-[11px] font-bold transition"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          triggerPhoneHaptic(12);
          onTuneVehicle?.({ spoiler: true });
        }}
        className="w-full py-2.5 rounded-xl bg-cyan-500/25 border border-cyan-400/50 hover:bg-cyan-500/35 active:scale-[0.98] text-xs font-black text-cyan-100 transition"
      >
        Instalar Alerón Deportivo
      </button>
    </div>
  );
}

interface PhoneGigsAppProps {
  onStartGig: (kind: StreetGigKind) => void;
  onStartStreetRace?: (id: StreetRaceDef['id']) => void;
  onStartSoapboxRace?: () => void;
  onClose: () => void;
}

export function PhoneGigsApp({
  onStartGig,
  onStartStreetRace,
  onStartSoapboxRace,
  onClose,
}: PhoneGigsAppProps) {
  return (
    <div className="space-y-2">
      {onStartStreetRace && (
        <div className="space-y-1.5 pb-2 border-b border-white/10">
          <div className="text-[10px] uppercase tracking-wider font-bold text-amber-300">
            Carreras Callejeras 3D
          </div>
          {onStartSoapboxRace && (
            <button
              type="button"
              onClick={() => {
                onStartSoapboxRace();
                onClose();
              }}
              className="w-full text-left px-3 py-2 rounded-xl bg-rose-500/20 border border-rose-400/50 hover:bg-rose-500/30 flex items-center justify-between transition"
            >
              <div>
                <div className="text-xs font-bold text-rose-200 flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-amber-300" /> Bajada Coches de Madera
                </div>
                <div className="text-[10px] text-white/75">El Panecillo · 3 rivales + baches + turbos</div>
              </div>
              <span className="text-xs font-black text-amber-300 shrink-0 ml-2">+$200</span>
            </button>
          )}
          {STREET_RACES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                onStartStreetRace(r.id);
                onClose();
              }}
              className="w-full text-left px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/40 hover:bg-amber-500/25 flex items-center justify-between transition"
            >
              <div>
                <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                  <Flag className="w-3.5 h-3.5" /> {r.name}
                </div>
                <div className="text-[10px] text-white/75">
                  {r.regionLabel} · {r.checkpoints.length} checkpoints
                </div>
              </div>
              <span className="text-xs font-black text-emerald-300 shrink-0 ml-2">+${r.reward}</span>
            </button>
          ))}
        </div>
      )}

      <div className="text-[10px] uppercase tracking-wider font-bold text-emerald-300">
        Encargos Callejeros (+Platica)
      </div>
      {GIG_OPTIONS.map((gig) => (
        <button
          key={gig.kind}
          type="button"
          onClick={() => {
            onStartGig(gig.kind);
            onClose();
          }}
          className={`w-full text-left px-3 py-2.5 rounded-xl border transition ${gig.cardClass}`}
        >
          <div className={`text-xs font-bold flex items-center gap-1.5 ${gig.titleClass}`}>
            <gig.icon className="w-3.5 h-3.5" /> {gig.title}
          </div>
          <div className="text-[10.5px] text-white/80">{gig.desc}</div>
        </button>
      ))}
    </div>
  );
}
