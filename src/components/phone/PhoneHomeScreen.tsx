import {
  Camera,
  Car,
  Clock,
  CloudRain,
  Hash,
  MapPin,
  Navigation,
  PartyPopper,
  Radio,
  Rocket,
  Sparkles,
  Square,
  Star,
  Sun,
  Video,
  Wrench,
} from 'lucide-react';
import { clipRecorder, type ClipRecorderState } from '../../game/clipRecorder';
import type { HudSnapshot } from '../../game/types';
import { HomeAppIcon, triggerPhoneHaptic, type PhoneTab } from './phoneShared';

interface PhoneHomeScreenProps {
  hud: HudSnapshot;
  clipState: ClipRecorderState;
  onOpenTab: (tab: PhoneTab) => void;
  onCycleTime: () => void;
  onOpenPhoto: () => void;
  onLaunchFirework?: () => void;
  onSprayFoam?: () => void;
  onClose: () => void;
}

export function PhoneHomeScreen({
  hud,
  clipState,
  onOpenTab,
  onCycleTime,
  onOpenPhoto,
  onLaunchFirework,
  onSprayFoam,
  onClose,
}: PhoneHomeScreenProps) {
  const platicaBalance = hud.platica ?? hud.walletPlatica ?? 0;
  const dayLabel = hud.timeOfDay?.label ?? 'Día';
  const weatherText = hud.timeOfDay?.weatherText ?? hud.weatherLabel ?? 'Despejado';
  const isRaining = Boolean(hud.timeOfDay?.raining);

  /** Ejecuta una acción del celular y lo guarda. */
  const act = (action: () => void) => {
    triggerPhoneHaptic(12);
    action();
    onClose();
  };

  return (
    <>
      <div className="phone-ticket">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 min-w-0 text-[10.5px] font-extrabold uppercase tracking-wide text-[#ffd100]">
            {isRaining ? <CloudRain className="w-3.5 h-3.5 shrink-0" /> : <Sun className="w-3.5 h-3.5 shrink-0" />}
            <span className="truncate">
              {dayLabel} · {weatherText}
            </span>
          </span>
          <span className="sticker shrink-0 px-2 text-[12px] font-mono-num font-black">
            ${platicaBalance.toLocaleString('es-EC')}
          </span>
        </div>

        <div className="mt-1.5 flex items-center gap-1.5">
          <MapPin className="w-4 h-4 shrink-0 text-[#ffd100]" />
          <span className="font-headline uppercase text-[17px] leading-tight truncate">{hud.locationLabel}</span>
        </div>

        {hud.activeGig && (
          <div className="mt-2 flex items-center gap-1.5 text-[11px] font-bold">
            <Star className="w-3.5 h-3.5 shrink-0 text-[#ffd100] fill-[#ffd100]" />
            <span className="truncate">
              {hud.activeGig.title} · {hud.activeGig.distanceM} m
            </span>
          </div>
        )}

        {hud.radio && (
          <div className="phone-ticket-radio mt-2 pt-1.5 border-t-2 border-dashed border-white/30 flex items-center justify-between gap-2 text-[11px] font-bold">
            <span className="flex items-center gap-1.5 min-w-0">
              <Radio className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{hud.radio.stationName}</span>
            </span>
            <span className="font-mono-num shrink-0 text-[#ffd100]">{hud.radio.freq}</span>
          </div>
        )}
      </div>

      <div className="phone-apps grid grid-cols-4 gap-x-1.5 gap-y-3 pt-1">
        <HomeAppIcon label="GPS" icon={MapPin} tone="blue" onClick={() => onOpenTab('gps')} />
        <HomeAppIcon label="Radio FM" icon={Radio} tone="red" onClick={() => onOpenTab('radio')} />
        <HomeAppIcon label="Vehículos" icon={Car} tone="yellow" onClick={() => onOpenTab('cars')} />
        <HomeAppIcon label="Carreras" icon={Navigation} tone="green" onClick={() => onOpenTab('gigs')} />
        <HomeAppIcon label="Taller" icon={Wrench} tone="cyan" onClick={() => onOpenTab('tuning')} />
        <HomeAppIcon label="Eventos" icon={PartyPopper} tone="orange" onClick={() => onOpenTab('events')} />
        <HomeAppIcon label="Claves 593" icon={Hash} tone="purple" onClick={() => onOpenTab('codes')} />
        <HomeAppIcon
          label="Hora"
          icon={Clock}
          tone="sky"
          onClick={() => {
            triggerPhoneHaptic(10);
            onCycleTime();
          }}
        />
        <HomeAppIcon
          label="Cámara"
          icon={Camera}
          tone="paper"
          onClick={() => {
            triggerPhoneHaptic(10);
            onOpenPhoto();
          }}
        />
        <HomeAppIcon label="Cohete" icon={Rocket} tone="yellow" onClick={() => act(() => onLaunchFirework?.())} />
        <HomeAppIcon label="Espuma" icon={Sparkles} tone="pink" onClick={() => act(() => onSprayFoam?.())} />
        <HomeAppIcon
          label={clipState.recording ? `REC ${clipState.remainingSec}s` : 'Clip 15s'}
          icon={clipState.recording ? Square : Video}
          tone={clipState.recording ? 'red' : 'blue'}
          badge={clipState.recording ? 'REC' : undefined}
          pulse={clipState.recording}
          onClick={() => act(() => clipRecorder.toggle())}
        />
      </div>
    </>
  );
}
