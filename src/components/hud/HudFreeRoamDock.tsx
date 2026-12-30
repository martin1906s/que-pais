import {
  Bike,
  Bus,
  Camera,
  Car,
  Clock,
  Eye,
  Gauge,
  MapPin,
  Plane,
  Ship,
  Smartphone,
  Square,
  Star,
  Truck,
  Video,
  Wrench,
  X,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import { clipRecorder, type ClipRecorderState } from '../../game/clipRecorder';
import type { HudSnapshot } from '../../game/types';
import { NowPlayingCard } from '../NowPlayingCard';

interface HudFreeRoamDockProps {
  hud: HudSnapshot;
  vehicle?: string;
  inTransit: boolean;
  onCycleTime?: () => void;
  onTogglePhotoPro?: () => void;
  onOpenVehicleWheel: () => void;
  onSelectVehicleEnabled: boolean;
  onToggleCamera?: () => void;
  onToggleFreeRoamVehicle?: () => void;
  onOpenPhone: () => void;
  onExitFreeRoam: () => void;
  onNextRadio?: () => void;
}

function VehicleDockIcon({ vehicle }: { vehicle?: string }) {
  if (vehicle === 'pickup') return <Truck />;
  if (vehicle === 'bus') return <Bus />;
  if (vehicle === 'helicopter') return <Plane />;
  if (vehicle === 'boat') return <Ship />;
  if (vehicle === 'bike') return <Bike />;
  if (vehicle === 'moto') return <Gauge />;
  return <Car />;
}

export function HudFreeRoamDock({
  hud,
  vehicle,
  inTransit,
  onCycleTime,
  onTogglePhotoPro,
  onOpenVehicleWheel,
  onSelectVehicleEnabled,
  onToggleCamera,
  onToggleFreeRoamVehicle,
  onOpenPhone,
  onExitFreeRoam,
  onNextRadio,
}: HudFreeRoamDockProps) {
  return (
    <>
      <NowPlayingCard radio={vehicle ? hud.radio : null} onNextRadio={onNextRadio} />
      <div className="hud-dock pointer-events-auto" role="toolbar" aria-label="Acciones del mundo abierto">
        {hud.timeOfDay && (
          <button
            type="button"
            onClick={onCycleTime}
            className="hud-dock-btn"
            style={{ '--dock-accent': '#38bdf8' } as CSSProperties}
            title="Cambiar hora"
            aria-label={`Hora ${hud.timeOfDay.clockText}. Cambiar hora`}
          >
            <Clock />
            <span className="font-mono-num">{hud.timeOfDay.clockText}</span>
          </button>
        )}
        {onTogglePhotoPro && (
          <button
            type="button"
            onClick={onTogglePhotoPro}
            className={`hud-dock-btn ${hud.photoMode ? 'is-on' : ''}`}
            style={{ '--dock-accent': '#a78bfa' } as CSSProperties}
            aria-pressed={!!hud.photoMode}
            aria-label="Modo Foto PRO"
          >
            <Camera />
            <span className="hud-dock-label">Foto</span>
          </button>
        )}
        {onSelectVehicleEnabled && !inTransit && (
          <button
            type="button"
            onClick={onOpenVehicleWheel}
            className="hud-dock-btn"
            style={{ '--dock-accent': '#ffd100' } as CSSProperties}
            aria-label="Selector radial de vehículos"
          >
            <Car />
            <span className="hud-dock-label">Vehículos</span>
          </button>
        )}
        {onToggleCamera && (
          <button
            type="button"
            onClick={onToggleCamera}
            className="hud-dock-btn"
            style={{ '--dock-accent': '#22d3ee' } as CSSProperties}
            aria-label="Cambiar cámara 360 o primera persona"
          >
            <Eye />
            <span className="hud-dock-label">{hud.cameraMode === 'first' ? '1.ª Pers.' : '360°'}</span>
          </button>
        )}
        {!inTransit && (
          <button
            type="button"
            onClick={onToggleFreeRoamVehicle}
            className={`hud-dock-btn is-icon ${vehicle ? 'is-on' : ''}`}
            style={{ '--dock-accent': '#fb923c' } as CSSProperties}
            title={vehicle ? 'Bajarse' : 'Subirse al vehículo'}
            aria-label={vehicle ? 'Bajarse del vehículo' : 'Subirse al vehículo'}
          >
            <VehicleDockIcon vehicle={hud.freeRoamVehicle} />
          </button>
        )}
        <button
          type="button"
          onClick={onOpenPhone}
          className="hud-dock-btn is-icon"
          style={{ '--dock-accent': '#34d399' } as CSSProperties}
          title="Celular"
          aria-label="Abrir Celular"
        >
          <Smartphone />
        </button>
        <span className="hud-dock-sep" aria-hidden="true" />
        <button
          type="button"
          onClick={onExitFreeRoam}
          className="hud-dock-btn is-icon is-exit"
          title="Salir"
          aria-label="Salir"
        >
          <X />
        </button>
      </div>
    </>
  );
}

interface HudFreeRoamChipsProps {
  hud: HudSnapshot;
  vehicle?: string;
  clipState: ClipRecorderState;
}

export function HudFreeRoamChips({ hud, vehicle, clipState }: HudFreeRoamChipsProps) {
  return (
    <>
      {hud.wanted && hud.wanted.stars > 0 && (
        <div
          className={`floating-glass px-2.5 py-1 rounded-full border-rose-500/80 bg-rose-950/80 flex items-center gap-0.5 ${
            hud.wanted.escaping ? 'animate-pulse' : ''
          }`}
          aria-label={`Nivel de relajo: ${hud.wanted.stars} estrellas`}
        >
          {[0, 1, 2].map((i) => (
            <Star
              key={i}
              className={`w-3.5 h-3.5 ${
                i < (hud.wanted?.stars ?? 0) ? 'text-amber-300 fill-amber-300' : 'text-white/25'
              }`}
            />
          ))}
        </div>
      )}
      {vehicle && (
        <div className="floating-glass px-2.5 py-1 rounded-full text-[11px] font-mono-num font-black text-white border-white/25 flex items-center gap-1.5">
          <Gauge className="w-3 h-3 text-amber-300" />
          <span className="text-amber-300">{hud.vehicleSpeedKmh ?? 0}</span>
          <span className={hud.vehicleGear === 'R' ? 'text-rose-400' : hud.vehicleGear === 4 ? 'text-amber-300' : 'text-sky-300'}>
            {hud.vehicleGear === 'R' ? 'R' : `M${hud.vehicleGear ?? 2}`}
          </span>
          {(hud.vehicleHealth ?? 100) < 95 && (
            <span
              className={`flex items-center gap-0.5 ${
                (hud.vehicleHealth ?? 100) < 55 ? 'text-rose-400' : 'text-emerald-300'
              }`}
            >
              <Wrench className="w-3 h-3" />
              {hud.vehicleHealth}%
            </span>
          )}
        </div>
      )}
      {hud.activeGig && (
        <div className="floating-glass px-2.5 py-1 rounded-full text-[11px] font-black text-emerald-300 border-emerald-400/60 flex items-center gap-1">
          <MapPin className="w-3 h-3" />
          <span>{hud.activeGig.distanceM} m</span>
        </div>
      )}
      {hud.viral && hud.viral.live && (
        <div className="floating-glass px-2.5 py-1 rounded-full text-[11px] font-bold text-white border-rose-500/70 bg-rose-950/75 flex items-center gap-1.5 max-w-[260px]">
          <span className="px-1.5 py-0.5 rounded bg-rose-600 text-[9px] font-black uppercase">LIVE</span>
          <Eye className="w-3 h-3 text-rose-300 shrink-0" />
          <span className="font-mono-num text-amber-300 shrink-0">
            {hud.viral.views >= 1000 ? `${(hud.viral.views / 1000).toFixed(1)}k` : hud.viral.views}
          </span>
          <span className="truncate text-[10px] text-white/90">{hud.viral.comment}</span>
        </div>
      )}
      {hud.slowMoActive && (
        <div className="floating-glass px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider text-amber-300 border-amber-400/70">
          SLOW-MO
        </div>
      )}
      {clipState.recording && (
        <button
          type="button"
          onClick={() => clipRecorder.stop()}
          className="pointer-events-auto floating-glass px-2.5 py-1 rounded-full text-[11px] font-mono-num font-black text-rose-300 border-rose-500/80 bg-rose-950/80 flex items-center gap-1 animate-pulse"
          aria-label="Detener grabación"
        >
          <Video className="w-3 h-3" />
          <span>REC {clipState.remainingSec}s</span>
          <Square className="w-2.5 h-2.5 fill-current" />
        </button>
      )}
    </>
  );
}
