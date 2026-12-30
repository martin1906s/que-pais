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
  const [ripple, setRipple] = useState<{ x: number; y: number; key: number } | null>(null);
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

  const triggerRipple = (clientX: number, clientY: number) => {
    const rect = phoneRef.current?.getBoundingClientRect();
    if (!rect) return;
    setRipple({ x: clientX - rect.left, y: clientY - rect.top, key: Date.now() });
    triggerPhoneHaptic(8);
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

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-auto flex items-center sm:items-end justify-center sm:justify-end p-2.5 sm:p-5 bg-black/45 backdrop-blur-[3px]"
      onClick={onClose}
    >
      <div
        ref={phoneRef}
        className="relative w-[304px] sm:w-[328px] h-[min(600px,92vh)] max-h-[92vh] rounded-[2.4rem] p-[7px] flex flex-col transition-transform duration-150 ease-out select-none shadow-[0_32px_80px_rgba(0,0,0,0.92),0_0_0_1px_rgba(255,255,255,0.16),inset_0_1px_2px_rgba(255,255,255,0.35),inset_0_-2px_6px_rgba(0,0,0,0.8)]"
        style={{
          background:
            'linear-gradient(145deg, #4b5563 0%, #242933 18%, #14171f 52%, #29303d 84%, #101319 100%)',
          transform: `perspective(1200px) rotateX(${tilt.rx.toFixed(1)}deg) rotateY(${tilt.ry.toFixed(1)}deg)`,
        }}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => {
          triggerRipple(e.clientX, e.clientY);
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
          if (e.clientX - st.x > 64 && Math.abs(e.clientY - st.y) < 48 && tab !== 'home') {
            goHome();
          }
        }}
        role="dialog"
        aria-label="Celular 593 OS"
      >
        <div className="pointer-events-none absolute inset-[2px] rounded-[2.25rem] border border-white/15" />

        <div
          className="pointer-events-none absolute -left-[3.5px] top-[72px] w-[3.5px] h-5 rounded-l-sm bg-gradient-to-b from-slate-300 via-slate-500 to-slate-700 shadow-md"
          aria-hidden="true"
        />
        <button
          type="button"
          onClick={() => handleVolume(15)}
          className="absolute -left-[4px] top-[104px] w-[4px] h-9 rounded-l-md bg-gradient-to-b from-slate-300 via-slate-500 to-slate-700 active:translate-x-[1px] shadow-md border-y border-l border-white/25"
          aria-label="Subir volumen"
          title="Subir volumen"
        />
        <button
          type="button"
          onClick={() => handleVolume(-15)}
          className="absolute -left-[4px] top-[148px] w-[4px] h-9 rounded-l-md bg-gradient-to-b from-slate-300 via-slate-500 to-slate-700 active:translate-x-[1px] shadow-md border-y border-l border-white/25"
          aria-label="Bajar volumen"
          title="Bajar volumen"
        />
        <button
          type="button"
          onClick={() => {
            triggerPhoneHaptic(16);
            onClose();
          }}
          className="absolute -right-[4px] top-[118px] w-[4px] h-14 rounded-r-md bg-gradient-to-b from-slate-300 via-slate-500 to-slate-700 active:-translate-x-[1px] shadow-md border-y border-r border-white/25"
          aria-label="Botón de encendido"
          title="Bloquear / Cerrar"
        />

        <div className="relative flex-1 min-h-0 rounded-[2rem] bg-[#060b18] text-white flex flex-col overflow-hidden border border-black shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]">
          <div
            className="pointer-events-none absolute inset-0 z-0"
            style={{
              background:
                'radial-gradient(circle at 82% 14%, rgba(250,204,21,0.18) 0%, rgba(250,204,21,0) 42%), radial-gradient(circle at 18% 42%, rgba(37,99,235,0.28) 0%, rgba(37,99,235,0) 52%), radial-gradient(circle at 75% 84%, rgba(225,29,72,0.18) 0%, rgba(225,29,72,0) 48%), linear-gradient(180deg, #071128 0%, #0b1734 45%, #070d1f 100%)',
            }}
          />
          <div
            className="pointer-events-none absolute inset-0 z-20 opacity-20"
            style={{
              background:
                'linear-gradient(132deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.06) 28%, transparent 48%)',
            }}
          />
          {ripple && (
            <span
              key={ripple.key}
              className="pointer-events-none absolute z-30 w-8 h-8 -ml-4 -mt-4 rounded-full bg-sky-300/30 animate-ping"
              style={{ left: ripple.x, top: ripple.y, animationDuration: '340ms', animationIterationCount: 1 }}
            />
          )}
          {volToast !== null && (
            <div className="pointer-events-none absolute left-2.5 top-14 z-30 w-2 h-24 rounded-full bg-black/75 border border-white/20 overflow-hidden flex flex-col justify-end shadow-lg">
              <div className="w-full bg-sky-400 transition-all" style={{ height: `${volToast}%` }} />
            </div>
          )}

          {/* Status bar + Dynamic Island */}
          <div className="relative z-10 shrink-0 flex items-center justify-between px-4 pt-2.5 pb-1.5 text-[10px] font-mono-num">
            <span className="font-bold text-white tracking-tight text-[11px]">{clockText}</span>
            <div className="absolute left-1/2 -translate-x-1/2 top-2 px-2.5 h-[22px] rounded-full bg-black border border-white/15 flex items-center gap-1.5 shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  (hud.wanted?.stars ?? 0) > 0
                    ? 'bg-red-500 animate-pulse'
                    : hud.radio
                      ? 'bg-emerald-400 animate-pulse'
                      : 'bg-sky-400'
                }`}
              />
              <span className="text-[8.5px] font-bold text-white/85 tracking-wider uppercase">
                {(hud.wanted?.stars ?? 0) > 0 ? 'ALERTA' : hud.radio?.freq ?? '593 OS'}
              </span>
              <span className="relative w-2.5 h-2.5 rounded-full bg-[#09152b] border border-sky-400/40 flex items-center justify-center">
                <span className="w-1 h-1 rounded-full bg-indigo-400/70" />
                <span className="absolute top-[1.5px] right-[1.5px] w-[2px] h-[2px] rounded-full bg-white/85" />
              </span>
            </div>
            <div className="flex items-center gap-1 text-white/90">
              <span className="text-[8.5px] font-black tracking-tight text-sky-300">593 5G</span>
              <Signal className="w-3 h-3" />
              <Wifi className="w-3 h-3" />
              <BatteryFull className="w-4 h-4 text-emerald-400" />
            </div>
          </div>

          {currentApp && (
            <div className="relative z-10 shrink-0 flex items-center justify-between gap-2 px-3 py-2 bg-slate-950/85 backdrop-blur-md border-y border-white/15 shadow-sm">
              <button
                type="button"
                onClick={goHome}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 active:scale-95 text-[11px] font-extrabold text-white border border-white/20 transition"
                aria-label="Volver al menú de aplicaciones"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Inicio</span>
              </button>
              <div className="flex items-center gap-1.5 min-w-0">
                <span className={`p-1 rounded-lg border ${currentApp.chipBg}`}>
                  <currentApp.icon className={`w-3.5 h-3.5 ${currentApp.accent}`} />
                </span>
                <span className="text-xs font-black text-white truncate">{currentApp.title}</span>
              </div>
            </div>
          )}

          <div className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain px-3.5 py-2.5 space-y-3">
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

          {/* Bottom navigation dock */}
          <div className="relative z-10 shrink-0 px-4 py-2 bg-black/75 backdrop-blur-md border-t border-white/15 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                if (tab !== 'home') goHome();
                else {
                  triggerPhoneHaptic(10);
                  onClose();
                }
              }}
              className={`flex items-center justify-center w-9 h-8 rounded-full border transition active:scale-90 ${
                tab !== 'home'
                  ? 'bg-sky-500/25 border-sky-400/50 text-sky-200 hover:bg-sky-500/35'
                  : 'bg-white/10 border-white/15 text-white/80 hover:bg-white/20'
              }`}
              aria-label={tab !== 'home' ? 'Volver al inicio' : 'Cerrar celular'}
              title={tab !== 'home' ? 'Volver al inicio' : 'Cerrar'}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goHome}
              className="flex-1 flex flex-col items-center justify-center py-2 group focus:outline-none"
              aria-label="Menú de aplicaciones"
              title="Inicio"
            >
              <span
                className={`block h-1.5 rounded-full transition-all duration-150 ${
                  tab !== 'home'
                    ? 'w-28 bg-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.85)] group-hover:bg-white'
                    : 'w-24 bg-white/50 group-hover:bg-white/80'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => {
                triggerPhoneHaptic(10);
                onClose();
              }}
              className="flex items-center justify-center w-9 h-8 rounded-full bg-white/10 border border-white/15 text-white/85 hover:bg-rose-500/30 hover:border-rose-400/50 hover:text-rose-100 active:scale-90 transition"
              aria-label="Cerrar celular"
              title="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
