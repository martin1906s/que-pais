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

  return (
    <>
      <div className="rounded-2xl bg-white/[0.08] backdrop-blur-md border border-white/15 p-3 shadow-[0_8px_24px_rgba(0,0,0,0.35)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {isRaining ? (
              <CloudRain className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            )}
            <span className="text-[10px] uppercase tracking-wider text-amber-200/95 font-bold truncate">
              {dayLabel} · {weatherText}
            </span>
          </div>
          <span className="shrink-0 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-[11px] font-mono-num font-black text-emerald-300">
            ${platicaBalance.toLocaleString('es-EC')}
          </span>
        </div>

        <div className="mt-1.5 flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-sky-300 shrink-0" />
          <div className="text-sm font-black text-white truncate">{hud.locationLabel}</div>
        </div>

        {hud.activeGig && (
          <div className="mt-2 px-2 py-1 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center gap-1.5 text-[10.5px] text-emerald-200 font-bold">
            <Star className="w-3 h-3 text-amber-300 fill-amber-300 shrink-0" />
            <span className="truncate">
              {hud.activeGig.title} · {hud.activeGig.distanceM} m
            </span>
          </div>
        )}

        {hud.radio && (
          <div className="mt-1.5 px-2 py-1 rounded-xl bg-rose-500/15 border border-rose-400/30 flex items-center justify-between gap-2 text-[10px]">
            <span className="flex items-center gap-1.5 text-rose-200 font-bold truncate">
              <Radio className="w-3 h-3 text-rose-300 shrink-0" />
              <span className="truncate">{hud.radio.stationName}</span>
            </span>
            <span className="font-mono-num font-bold text-amber-300 shrink-0">{hud.radio.freq}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-4 gap-x-2 gap-y-3 pt-0.5">
        <HomeAppIcon
          label="GPS"
          icon={MapPin}
          gradient="bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600"
          onClick={() => onOpenTab('gps')}
        />
        <HomeAppIcon
          label="Radio FM"
          icon={Radio}
          gradient="bg-gradient-to-br from-rose-400 via-pink-500 to-rose-700"
          onClick={() => onOpenTab('radio')}
        />
        <HomeAppIcon
          label="Vehículos"
          icon={Car}
          gradient="bg-gradient-to-br from-amber-400 via-orange-500 to-amber-700"
          onClick={() => onOpenTab('cars')}
        />
        <HomeAppIcon
          label="Carreras"
          icon={Navigation}
          gradient="bg-gradient-to-br from-emerald-400 via-teal-500 to-emerald-700"
          onClick={() => onOpenTab('gigs')}
        />
        <HomeAppIcon
          label="Taller"
          icon={Wrench}
          gradient="bg-gradient-to-br from-cyan-400 via-sky-500 to-blue-700"
          onClick={() => onOpenTab('tuning')}
        />
        <HomeAppIcon
          label="Eventos"
          icon={PartyPopper}
          gradient="bg-gradient-to-br from-orange-400 via-amber-500 to-red-600"
          onClick={() => onOpenTab('events')}
        />
        <HomeAppIcon
          label="Claves 593"
          icon={Hash}
          gradient="bg-gradient-to-br from-fuchsia-400 via-purple-500 to-indigo-700"
          onClick={() => onOpenTab('codes')}
        />
        <HomeAppIcon
          label="Hora"
          icon={Clock}
          gradient="bg-gradient-to-br from-indigo-400 via-violet-500 to-slate-700"
          onClick={() => {
            triggerPhoneHaptic(10);
            onCycleTime();
          }}
        />
        <HomeAppIcon
          label="Cámara"
          icon={Camera}
          gradient="bg-gradient-to-br from-slate-400 via-slate-600 to-slate-800"
          onClick={() => {
            triggerPhoneHaptic(10);
            onOpenPhoto();
          }}
        />
        <HomeAppIcon
          label="Cohete"
          icon={Rocket}
          gradient="bg-gradient-to-br from-yellow-400 via-amber-500 to-orange-600"
          onClick={() => {
            triggerPhoneHaptic(12);
            onLaunchFirework?.();
            onClose();
          }}
        />
        <HomeAppIcon
          label="Espuma"
          icon={Sparkles}
          gradient="bg-gradient-to-br from-violet-400 via-purple-500 to-fuchsia-600"
          onClick={() => {
            triggerPhoneHaptic(12);
            onSprayFoam?.();
            onClose();
          }}
        />
        <HomeAppIcon
          label={clipState.recording ? `REC ${clipState.remainingSec}s` : 'Clip 15s'}
          icon={clipState.recording ? Square : Video}
          gradient={
            clipState.recording
              ? 'bg-gradient-to-br from-rose-500 via-red-600 to-rose-800'
              : 'bg-gradient-to-br from-sky-500 via-indigo-500 to-blue-700'
          }
          badge={clipState.recording ? 'REC' : undefined}
          pulse={clipState.recording}
          onClick={() => {
            triggerPhoneHaptic(12);
            clipRecorder.toggle();
            onClose();
          }}
        />
      </div>
    </>
  );
}
