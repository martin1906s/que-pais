import { MapPin, Navigation, Radio } from 'lucide-react';
import { WORLD_VENUES } from '../../game/engine/openWorldLayout';
import { RADIO_STATIONS, type RadioStationId } from '../../game/radio';
import type { VenueTheme } from '../../game/types';
import { PhoneRow, triggerPhoneHaptic } from './phoneShared';

interface PhoneGpsAppProps {
  visited: Set<string>;
  onFastTravel: (venue: VenueTheme) => void;
  onClose: () => void;
}

export function PhoneGpsApp({ visited, onFastTravel, onClose }: PhoneGpsAppProps) {
  const act = (action: () => void) => {
    triggerPhoneHaptic(10);
    action();
    onClose();
  };

  return (
    <div className="space-y-2">
      <div className="phone-label">Viaje rápido por el Ecuador</div>
      {WORLD_VENUES.map((v) => {
        const unlocked = visited.has(v.id);
        return (
          <PhoneRow
            key={v.id}
            icon={unlocked ? MapPin : Navigation}
            tone={unlocked ? 'blue' : 'paper'}
            dashed={!unlocked}
            title={v.name}
            sub={unlocked ? 'Ya lo conoces' : 'Por conocer'}
            meta={v.region}
            onClick={() => act(() => onFastTravel(v.id))}
          />
        );
      })}
    </div>
  );
}

interface PhoneRadioAppProps {
  activeStationId?: string;
  onSelectRadio: (station: RadioStationId) => void;
}

export function PhoneRadioApp({ activeStationId, onSelectRadio }: PhoneRadioAppProps) {
  return (
    <div className="space-y-2">
      {RADIO_STATIONS.map((st) => (
        <PhoneRow
          key={st.id}
          icon={Radio}
          tone="red"
          color={st.color}
          title={st.name}
          sub={st.tagline}
          meta={st.freq}
          active={activeStationId === st.id}
          onClick={() => {
            triggerPhoneHaptic(10);
            onSelectRadio(st.id);
          }}
        />
      ))}
    </div>
  );
}
