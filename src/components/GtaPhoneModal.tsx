import { ArrowLeft, BatteryFull, Signal, Wifi, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { clipRecorder, type ClipRecorderState } from '../game/clipRecorder';
import type { EcuadorEventKind } from '../game/engine/openWorldAttractions';
import type { StreetRaceDef } from '../game/engine/openWorldExtras';
import type { RadioStationId } from '../game/radio';
import type { HudSnapshot, VenueTheme } from '../game/types';
import { PhoneCodesApp, PhoneEventsApp } from './phone/PhoneChaosApps';
import { PhoneGpsApp, PhoneRadioApp } from './phone/PhoneGpsRadioApps';
import { PhoneHomeScreen } from './phone/PhoneHomeScreen';
import { PhoneCarsApp, PhoneGigsApp, PhoneTuningApp } from './phone/PhoneVehicleApps';
import {
  PHONE_APP_META,
  toneStyle,
  triggerPhoneHaptic,
  type GtaVehicleChoice,
  type PhoneTab,
  type StreetGigKind,
} from './phone/phoneShared';

export type { GtaVehicleChoice, StreetGigKind };

interface GtaPhoneModalProps {
  open: boolean;
  hud: HudSnapshot;
  onClose: () => void;
  onFastTravel: (venue: VenueTheme) => void;
  onSelectVehicle: (vehicle: GtaVehicleChoice) => void;
  onSelectRadio: (station: RadioStationId) => void;
  onStartGig: (kind: StreetGigKind) => void;
  onStartStreetRace?: (id: StreetRaceDef['id']) => void;
  onStartSoapboxRace?: () => void;
  onSelectEvent?: (event: EcuadorEventKind) => void;
  onSecretCode?: (code: string) => void;
  onTuneVehicle?: (patch: { paintHex?: number; neonHex?: number | null; spoiler?: boolean }) => void;
  onLaunchFirework?: () => void;
  onSprayFoam?: () => void;
  onCycleTime: () => void;
  onOpenPhoto: () => void;
}

/** Fondo de pantalla: el Pichincha y el sol, en tinta plana. */
function PhoneWallpaper() {
  return (
    <svg
      viewBox="0 0 320 150"
      preserveAspectRatio="xMidYMax slice"
      className="pointer-events-none absolute inset-x-0 bottom-[54px] w-full h-[150px]"
      aria-hidden="true"
    >
      <circle cx="248" cy="52" r="24" fill="#ffd100" opacity="0.75" />
      <path d="M0 150V100L58 62 92 84 150 30 188 74 214 58 320 118V150Z" fill="#034ea2" opacity="0.16" />
      <path d="M0 150V124L70 96 128 122 196 92 262 126 320 108V150Z" fill="#1f9d55" opacity="0.24" />
    </svg>
  );
}

export function GtaPhoneModal({
  open,
  hud,
  onClose,
  onFastTravel,
  onSelectVehicle,
  onSelectRadio,
  onStartGig,
  onStartStreetRace,
  onStartSoapboxRace,
  onSelectEvent,
  onSecretCode,
  onTuneVehicle,
  onLaunchFirework,
  onSprayFoam,
  onCycleTime,
  onOpenPhoto,
}: GtaPhoneModalProps) {
  const [tab, setTab] = useState<PhoneTab>('home');
  const [clipState, setClipState] = useState<ClipRecorderState>(() => clipRecorder.getState());
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });
  const [volToast, setVolToast] = useState<number | null>(null);
  const [, setVolLevel] = useState(75);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const phoneRef = useRef<HTMLDivElement | null>(null);

  const openTab = (next: PhoneTab) => {
    triggerPhoneHaptic(10);
    setTab(next);
  };

  const goHome = () => {
    triggerPhoneHaptic(10);
    setTab('home');
  };

  const closeWithHaptic = (ms = 10) => {
    triggerPhoneHaptic(ms);
    onClose();
  };

  const handleVolume = (delta: number) => {
    triggerPhoneHaptic(14);
    setVolLevel((prev) => {
      const next = Math.max(0, Math.min(100, prev + delta));
      setVolToast(next);
      return next;
    });
  };

  useEffect(() => {
    if (volToast === null) return;
    const id = window.setTimeout(() => setVolToast(null), 1200);
    return () => window.clearTimeout(id);
  }, [volToast]);

  useEffect(() => {
    if (!open) {
      setTab('home');
      setTilt({ rx: 0, ry: 0 });
    }
  }, [open]);

  useEffect(() => clipRecorder.subscribe(setClipState), []);

  if (!open) return null;

  const visited = new Set(hud.openWorld?.visited ?? []);
  const clockText = hud.timeOfDay?.clockText ?? '10:30';
  const currentApp = tab === 'home' ? null : PHONE_APP_META[tab];
  const alert = (hud.wanted?.stars ?? 0) > 0;

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-auto flex items-center sm:items-end justify-center sm:justify-end p-2.5 sm:p-5 bg-black/45"
      onClick={onClose}
    >
      {/* Celular con funda amarilla de taxi */}
      <div
        ref={phoneRef}
        className="phone-case relative w-[304px] sm:w-[328px] h-[min(600px,92vh)] max-h-[92vh] flex flex-col transition-transform duration-150 ease-out select-none"
        style={{
          transform: `perspective(1200px) rotateX(${tilt.rx.toFixed(1)}deg) rotateY(${tilt.ry.toFixed(1)}deg)`,
        }}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => {
          triggerPhoneHaptic(8);
          touchStartRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          if (e.pointerType !== 'mouse') return;
          const rect = phoneRef.current?.getBoundingClientRect();
          if (!rect) return;
          const nx = (e.clientX - rect.left) / rect.width - 0.5;
          const ny = (e.clientY - rect.top) / rect.height - 0.5;
          setTilt({ rx: -ny * 3.5, ry: nx * 4.5 });
        }}
        onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
        onPointerUp={(e) => {
          const st = touchStartRef.current;
          touchStartRef.current = null;
          if (!st) return;
          const dx = e.clientX - st.x;
          const dy = e.clientY - st.y;
          if (dx > 64 && Math.abs(dy) < 48 && tab !== 'home') {
            goHome();
          }
        }}
        role="dialog"
        aria-label="Celular 593 OS"
      >
        {/* Botones físicos */}
        <button
          type="button"
          onClick={() => handleVolume(15)}
          className="phone-side -left-[8px] top-[104px] h-9"
          aria-label="Subir volumen"
          title="Subir volumen"
        />
        <button
          type="button"
          onClick={() => handleVolume(-15)}
          className="phone-side -left-[8px] top-[148px] h-9"
          aria-label="Bajar volumen"
          title="Bajar volumen"
        />
        <button
          type="button"
          onClick={() => closeWithHaptic(16)}
          className="phone-side -right-[8px] top-[118px] h-14"
          aria-label="Botón de encendido"
          title="Bloquear / Cerrar"
        />

        <div className="phone-screen relative flex-1 min-h-0 flex flex-col overflow-hidden">
          <PhoneWallpaper />

          {volToast !== null && (
            <div className="pointer-events-none absolute left-2.5 top-12 z-30 w-3 h-24 rounded-full bg-white border-2 border-[#111] overflow-hidden flex flex-col justify-end">
              <div className="w-full bg-[#034ea2] transition-all" style={{ height: `${volToast}%` }} />
            </div>
          )}

          {/* Barra de estado */}
          <div className="relative z-10 shrink-0 flex items-center justify-between px-3.5 py-1.5 bg-[#111] text-white text-[11px] font-mono-num font-bold">
            <span>{clockText}</span>
            <span className={`phone-island ${alert ? 'is-alert' : ''}`}>{alert ? 'ALERTA' : (hud.radio?.freq ?? '593 OS')}</span>
            <span className="flex items-center gap-1">
              <span className="text-[9px] text-[#ffd100]">593 5G</span>
              <Signal className="w-3 h-3" />
              <Wifi className="w-3 h-3" />
              <BatteryFull className="w-4 h-4" />
            </span>
          </div>
          <div className="tricolor relative z-10 shrink-0 h-[5px] border-b-2 border-[#111]" />

          {currentApp && (
            <div className="phone-appbar relative z-10 shrink-0" style={toneStyle(currentApp.tone)}>
              <button type="button" onClick={goHome} className="phone-round" aria-label="Volver al menú de aplicaciones">
                <ArrowLeft aria-hidden="true" />
              </button>
              <span className="phone-appbar-title">{currentApp.title}</span>
              <currentApp.icon className="w-5 h-5 shrink-0" aria-hidden="true" />
            </div>
          )}

          <div className="phone-body relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-3 space-y-3">
            {tab === 'home' && (
              <PhoneHomeScreen
                hud={hud}
                clipState={clipState}
                onOpenTab={openTab}
                onCycleTime={onCycleTime}
                onOpenPhoto={onOpenPhoto}
                onLaunchFirework={onLaunchFirework}
                onSprayFoam={onSprayFoam}
                onClose={onClose}
              />
            )}
            {tab === 'gps' && <PhoneGpsApp visited={visited} onFastTravel={onFastTravel} onClose={onClose} />}
            {tab === 'radio' && <PhoneRadioApp activeStationId={hud.radio?.stationId} onSelectRadio={onSelectRadio} />}
            {tab === 'cars' && (
              <PhoneCarsApp currentVehicle={hud.freeRoamVehicle} onSelectVehicle={onSelectVehicle} onClose={onClose} />
            )}
            {tab === 'tuning' && <PhoneTuningApp onTuneVehicle={onTuneVehicle} />}
            {tab === 'gigs' && (
              <PhoneGigsApp
                onStartGig={onStartGig}
                onStartStreetRace={onStartStreetRace}
                onStartSoapboxRace={onStartSoapboxRace}
                onClose={onClose}
              />
            )}
            {tab === 'events' && <PhoneEventsApp onSelectEvent={onSelectEvent} onClose={onClose} />}
            {tab === 'codes' && <PhoneCodesApp onSecretCode={onSecretCode} onClose={onClose} />}
          </div>

          {/* Barra inferior de navegación */}
          <div className="relative z-10 shrink-0 flex items-center gap-3 px-3 py-1.5 bg-[#111] border-t-2 border-[#111]">
            <button
              type="button"
              onClick={() => {
                if (tab !== 'home') goHome();
                else closeWithHaptic();
              }}
              className="phone-round"
              aria-label={tab !== 'home' ? 'Volver al inicio' : 'Cerrar celular'}
              title={tab !== 'home' ? 'Volver al inicio' : 'Cerrar'}
            >
              <ArrowLeft aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goHome}
              className="flex-1 h-11 flex items-center justify-center"
              aria-label="Menú de aplicaciones"
              title="Inicio"
            >
              <span className={`block w-24 h-[7px] rounded-full ${tab !== 'home' ? 'bg-[#ffd100]' : 'bg-white/60'}`} />
            </button>
            <button
              type="button"
              onClick={() => closeWithHaptic()}
              className="phone-round is-close"
              aria-label="Cerrar celular"
              title="Cerrar"
            >
              <X aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
