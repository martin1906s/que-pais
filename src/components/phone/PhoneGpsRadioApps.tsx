import { WORLD_VENUES } from '../../game/engine/openWorldLayout';
import { RADIO_STATIONS, type RadioStationId } from '../../game/radio';
import type { VenueTheme } from '../../game/types';
import { triggerPhoneHaptic } from './phoneShared';

interface PhoneGpsAppProps {
  visited: Set<string>;
  onFastTravel: (venue: VenueTheme) => void;
  onClose: () => void;
}

export function PhoneGpsApp({ visited, onFastTravel, onClose }: PhoneGpsAppProps) {
  return (
    <div className="space-y-1.5">
      <div className="text-[10px] uppercase tracking-wider font-bold text-sky-300">
        Viaje Rápido · Destinos del Ecuador
      </div>
      {WORLD_VENUES.map((v) => {
        const unlocked = visited.has(v.id);
        return (
          <button
            key={v.id}
            type="button"
            onClick={() => {
              triggerPhoneHaptic(10);
              onFastTravel(v.id);
              onClose();
            }}
            className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between border transition ${
              unlocked
                ? 'bg-white/10 border-white/15 hover:bg-white/20 text-white'
                : 'bg-white/[0.04] border-white/10 text-white/70 hover:bg-white/10'
            }`}
          >
            <span className="truncate font-semibold">{v.name}</span>
            <span className="text-[10px] uppercase text-amber-300 font-bold shrink-0 ml-2">{v.region}</span>
          </button>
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
    <div className="space-y-1.5">
      {RADIO_STATIONS.map((st) => (
        <button
          key={st.id}
          type="button"
          onClick={() => {
            triggerPhoneHaptic(10);
            onSelectRadio(st.id);
          }}
          className={`w-full text-left px-3 py-2 rounded-xl border transition ${
            activeStationId === st.id
              ? 'bg-white/20 border-amber-300'
              : 'bg-white/[0.06] border-white/10 hover:bg-white/15'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold">
            <span>{st.name}</span>
            <span className="font-mono-num text-[10px]" style={{ color: st.color }}>
              {st.freq}
            </span>
          </div>
          <div className="text-[10px] text-white/65">{st.tagline}</div>
        </button>
      ))}
    </div>
  );
}
