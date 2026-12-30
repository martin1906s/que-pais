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
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { STREET_RACES, type StreetRaceDef } from '../../game/engine/openWorldExtras';
import { Button } from '../ui';
import { PhoneRow, triggerPhoneHaptic, type GtaVehicleChoice, type StreetGigKind, type Tone } from './phoneShared';

interface PhoneCarsAppProps {
  currentVehicle?: string;
  onSelectVehicle: (vehicle: GtaVehicleChoice) => void;
  onClose: () => void;
}

export function PhoneCarsApp({ currentVehicle, onSelectVehicle, onClose }: PhoneCarsAppProps) {
  const act = (action: () => void) => {
    triggerPhoneHaptic(10);
    action();
    onClose();
  };

  return (
    <div className="space-y-2">
      {(
        [
          ['taxi', Car, 'Taxi Amarillo', 'Rápido en ciudad y carretera'],
          ['pickup', Truck, 'Camioneta 4x4', 'Ideal para Sierra y Amazonía'],
          ['bus', Bus, 'Bus Interprovincial', 'Clásico de cooperativa'],
          ['helicopter', Plane, 'Helicóptero Tricolor', 'Vuela sobre todo Ecuador + Poncho-Ala'],
          ['boat', Ship, 'Lancha Rápida', 'Navega por el Guayas y Galápagos'],
          ['moto', Gauge, 'Moto Urbana', 'Ágil para escapar del tráfico'],
          ['bike', Bike, 'Bicicleta de Ruta', 'Al estilo Richard Carapaz'],
          ['kart', Flag, 'Coche de Madera', 'Leyenda de las bajadas de Quito'],
          ['foot', Footprints, 'Bajarse a pie', 'Caminar y conversar'],
        ] as Array<[GtaVehicleChoice, LucideIcon, string, string]>
      ).map(([id, Icon, title, sub]) => (
        <PhoneRow
          key={id}
          icon={Icon}
          tone="yellow"
          title={title}
          sub={sub}
          active={currentVehicle === id}
          meta={currentVehicle === id ? 'En uso' : undefined}
          onClick={() => act(() => onSelectVehicle(id))}
        />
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
      <div className="phone-card">
        <div className="phone-label">Pintura metálica</div>
        <div className="grid grid-cols-5 gap-2">
          {[0xfacc15, 0x0ea5e9, 0xef4444, 0x10b981, 0xa855f7].map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => {
                triggerPhoneHaptic(10);
                onTuneVehicle?.({ paintHex: hex });
              }}
              className="phone-swatch"
              style={{ backgroundColor: `#${hex.toString(16).padStart(6, '0')}` }}
              aria-label="Cambiar pintura"
            />
          ))}
        </div>
      </div>

      <div className="phone-card">
        <div className="phone-label">Neón bajo el chasis</div>
        <div className="grid grid-cols-4 gap-2">
          {(
            [
              ['Azul', 0x38bdf8],
              ['Rosa', 0xec4899],
              ['Verde', 0x22c55e],
              ['Off', null],
            ] as Array<[string, number | null]>
          ).map(([label, hex]) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                triggerPhoneHaptic(10);
                onTuneVehicle?.({ neonHex: hex });
              }}
              className="poster-btn poster-btn-dark h-11 text-[13px]"
              style={{ borderBottom: `5px solid ${hex === null ? '#6b7280' : `#${hex.toString(16).padStart(6, '0')}`}` }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <Button
        variant="primary"
        size="sm"
        icon={Wrench}
        fullWidth
        onClick={() => {
          triggerPhoneHaptic(12);
          onTuneVehicle?.({ spoiler: true });
        }}
      >
        Instalar alerón
      </Button>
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
  const act = (action: () => void) => {
    triggerPhoneHaptic(10);
    action();
    onClose();
  };

  return (
    <div className="space-y-2">
      {onStartStreetRace && (
        <>
          <div className="phone-label">Carreras callejeras</div>
          {onStartSoapboxRace && (
            <PhoneRow
              icon={Flame}
              tone="red"
              title="Bajada Coches de Madera"
              sub="El Panecillo · 3 rivales + baches + turbos"
              meta="+$200"
              onClick={() => act(onStartSoapboxRace)}
            />
          )}
          {STREET_RACES.map((r) => (
            <PhoneRow
              key={r.id}
              icon={Flag}
              tone="orange"
              title={r.name}
              sub={`${r.regionLabel} · ${r.checkpoints.length} checkpoints`}
              meta={`+$${r.reward}`}
              onClick={() => act(() => onStartStreetRace(r.id))}
            />
          ))}
        </>
      )}

      <div className="phone-label !mt-4">Encargos callejeros</div>
      {(
        [
          ['taxi', Car, 'yellow', 'Carrera de Taxi', 'Lleva a un pasajero hasta el destino marcado.', '+$45'],
          ['delivery', Package, 'green', 'Delivery de Encebollado', 'Entrega el pedido en el punto indicado.', '+$35'],
          ['race', Flag, 'orange', 'Pique Callejero', 'Sigue la baliza GPS hasta la meta.', '+$65'],
          ['bus_route', Bus, 'blue', 'Ruta de Bus', 'Recoge pasajeros en 2 paradas consecutivas.', '+$75'],
          ['photo_quest', Camera, 'pink', 'Reto Fotográfico', 'Llega al punto GPS y toma una postal.', '+$50'],
        ] as Array<[StreetGigKind, LucideIcon, Tone, string, string, string]>
      ).map(([kind, Icon, tone, title, sub, pay]) => (
        <PhoneRow
          key={kind}
          icon={Icon}
          tone={tone}
          title={title}
          sub={sub}
          meta={pay}
          onClick={() => act(() => onStartGig(kind))}
        />
      ))}
    </div>
  );
}
