import {
  ArrowLeft,
  BatteryFull,
  Bike,
  Bus,
  Camera,
  Car,
  Clock,
  CloudRain,
  Flag,
  Flame,
  Footprints,
  Gauge,
  Hash,
  MapPin,
  Navigation,
  Package,
  PartyPopper,
  Plane,
  Radio,
  Rocket,
  Ship,
  Signal,
  Sparkles,
  Square,
  Star,
  Sun,
  Truck,
  Video,
  Wifi,
  Wrench,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { clipRecorder, type ClipRecorderState } from '../game/clipRecorder';
import type { EcuadorEventKind } from '../game/engine/openWorldAttractions';
import { SECRET_CODES } from '../game/engine/openWorldChaos';
import { STREET_RACES, type StreetRaceDef } from '../game/engine/openWorldExtras';
import { WORLD_VENUES } from '../game/engine/openWorldLayout';
import type { EcuadorVehicleKind } from '../game/engine/openWorldTraffic';
import { RADIO_STATIONS, type RadioStationId } from '../game/radio';
import type { HudSnapshot, VenueTheme } from '../game/types';

export type GtaVehicleChoice = 'foot' | 'bike' | 'kart' | EcuadorVehicleKind;
export type StreetGigKind = 'taxi' | 'delivery' | 'race' | 'bus_route' | 'photo_quest';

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

type Tab = 'home' | 'gps' | 'radio' | 'cars' | 'gigs' | 'events' | 'codes' | 'tuning';
type AppTab = Exclude<Tab, 'home'>;

const APP_META: Record<AppTab, { title: string; icon: LucideIcon; accent: string; chipBg: string }> = {
  gps: { title: 'GPS Ecuador', icon: MapPin, accent: 'text-sky-300', chipBg: 'bg-sky-500/20 border-sky-400/35' },
  radio: { title: 'Radio FM 593', icon: Radio, accent: 'text-rose-300', chipBg: 'bg-rose-500/20 border-rose-400/35' },
  cars: { title: 'Vehículos & Taxi', icon: Car, accent: 'text-amber-300', chipBg: 'bg-amber-500/20 border-amber-400/35' },
  gigs: {
    title: 'Carreras & Chamba',
    icon: Navigation,
    accent: 'text-emerald-300',
    chipBg: 'bg-emerald-500/20 border-emerald-400/35',
  },
  tuning: { title: 'Taller & Tuneo 3D', icon: Wrench, accent: 'text-cyan-300', chipBg: 'bg-cyan-500/20 border-cyan-400/35' },
  events: {
    title: 'Eventos 593',
    icon: PartyPopper,
    accent: 'text-amber-300',
    chipBg: 'bg-amber-500/20 border-amber-400/35',
  },
  codes: {
    title: 'Claves 593',
    icon: Hash,
    accent: 'text-fuchsia-300',
    chipBg: 'bg-fuchsia-500/20 border-fuchsia-400/35',
  },
};

interface HomeAppIconProps {
  label: string;
  icon: LucideIcon;
  gradient: string;
  onClick: () => void;
  badge?: string;
  pulse?: boolean;
}

function HomeAppIcon({ label, icon: Icon, gradient, onClick, badge, pulse }: HomeAppIconProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col items-center gap-1.5 focus:outline-none"
    >
      <div
        className={`relative w-12 h-12 rounded-[15px] ${gradient} flex items-center justify-center shadow-[0_8px_18px_rgba(0,0,0,0.5),inset_0_1px_1px_rgba(255,255,255,0.55),inset_0_-2px_6px_rgba(0,0,0,0.28)] border border-white/25 group-hover:brightness-110 group-active:scale-90 transition-all duration-150 ${
          pulse ? 'animate-pulse ring-2 ring-rose-400/80' : ''
        }`}
      >
        {/* Subtle top glossy highlight */}
        <span
          className="pointer-events-none absolute inset-x-1 top-0.5 h-5 rounded-t-[12px] opacity-40"
          style={{
            background: 'linear-gradient(180deg, rgba(255,255,255,0.7) 0%, rgba(255,255,255,0) 100%)',
          }}
        />
        <Icon className="relative z-10 w-[22px] h-[22px] text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)]" />
        {badge && (
          <span className="absolute -top-1 -right-1 z-20 px-1.5 py-0.5 rounded-full bg-rose-500 text-[8px] font-black text-white shadow border border-white/40 leading-none">
            {badge}
          </span>
        )}
      </div>
      <span className="text-[10px] font-semibold text-white/95 tracking-tight leading-tight truncate max-w-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
        {label}
      </span>
    </button>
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
  const [tab, setTab] = useState<Tab>('home');
  const [dial, setDial] = useState('');
  const [clipState, setClipState] = useState<ClipRecorderState>(() => clipRecorder.getState());
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });
  const [ripple, setRipple] = useState<{ x: number; y: number; key: number } | null>(null);
  const [volToast, setVolToast] = useState<number | null>(null);
  const [, setVolLevel] = useState(75);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const phoneRef = useRef<HTMLDivElement | null>(null);

  const haptic = (ms = 10) => {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(ms);
      }
    } catch {
      // Ignore unsupported vibrate
    }
  };

  const openTab = (next: Tab) => {
    haptic(10);
    setTab(next);
  };

  const goHome = () => {
    haptic(10);
    setTab('home');
  };

  const triggerRipple = (clientX: number, clientY: number) => {
    const rect = phoneRef.current?.getBoundingClientRect();
    if (!rect) return;
    setRipple({ x: clientX - rect.left, y: clientY - rect.top, key: Date.now() });
    haptic(8);
  };

  const handleVolume = (delta: number) => {
    haptic(14);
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
  const platicaBalance = hud.platica ?? hud.walletPlatica ?? 0;
  const clockText = hud.timeOfDay?.clockText ?? '10:30';
  const dayLabel = hud.timeOfDay?.label ?? 'Día';
  const weatherText = hud.timeOfDay?.weatherText ?? hud.weatherLabel ?? 'Despejado';
  const isRaining = Boolean(hud.timeOfDay?.raining);
  const currentApp = tab === 'home' ? null : APP_META[tab];

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-auto flex items-center sm:items-end justify-center sm:justify-end p-2.5 sm:p-5 bg-black/45 backdrop-blur-[3px]"
      onClick={onClose}
    >
      {/* Brushed Dark-Titanium Smartphone Chassis */}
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
          const dx = e.clientX - st.x;
          const dy = e.clientY - st.y;
          if (dx > 64 && Math.abs(dy) < 48 && tab !== 'home') {
            goHome();
          }
        }}
        role="dialog"
        aria-label="Celular 593 OS"
      >
        {/* Subtle metallic inner bezel rim */}
        <div className="pointer-events-none absolute inset-[2px] rounded-[2.25rem] border border-white/15" />

        {/* Physical Side Buttons — Left: Action + Volume Up + Volume Down */}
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
        {/* Physical Side Button — Right: Power / Lock */}
        <button
          type="button"
          onClick={() => {
            haptic(16);
            onClose();
          }}
          className="absolute -right-[4px] top-[118px] w-[4px] h-14 rounded-r-md bg-gradient-to-b from-slate-300 via-slate-500 to-slate-700 active:-translate-x-[1px] shadow-md border-y border-r border-white/25"
          aria-label="Botón de encendido"
          title="Bloquear / Cerrar"
        />

        {/* Inner OLED Glass Screen */}
        <div className="relative flex-1 min-h-0 rounded-[2rem] bg-[#060b18] text-white flex flex-col overflow-hidden border border-black shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]">
          {/* Deep Ecuadorian Andean Night / Twilight Wallpaper */}
          <div
            className="pointer-events-none absolute inset-0 z-0"
            style={{
              background:
                'radial-gradient(circle at 82% 14%, rgba(250,204,21,0.18) 0%, rgba(250,204,21,0) 42%), radial-gradient(circle at 18% 42%, rgba(37,99,235,0.28) 0%, rgba(37,99,235,0) 52%), radial-gradient(circle at 75% 84%, rgba(225,29,72,0.18) 0%, rgba(225,29,72,0) 48%), linear-gradient(180deg, #071128 0%, #0b1734 45%, #070d1f 100%)',
            }}
          />

          {/* Subtle Top Glass Specular Reflection */}
          <div
            className="pointer-events-none absolute inset-0 z-20 opacity-20"
            style={{
              background:
                'linear-gradient(132deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.06) 28%, transparent 48%)',
            }}
          />

          {/* Tactile touch ripple */}
          {ripple && (
            <span
              key={ripple.key}
              className="pointer-events-none absolute z-30 w-8 h-8 -ml-4 -mt-4 rounded-full bg-sky-300/30 animate-ping"
              style={{ left: ripple.x, top: ripple.y, animationDuration: '340ms', animationIterationCount: 1 }}
            />
          )}

          {/* Physical volume HUD overlay */}
          {volToast !== null && (
            <div className="pointer-events-none absolute left-2.5 top-14 z-30 w-2 h-24 rounded-full bg-black/75 border border-white/20 overflow-hidden flex flex-col justify-end shadow-lg">
              <div className="w-full bg-sky-400 transition-all" style={{ height: `${volToast}%` }} />
            </div>
          )}

          {/* Live Status Bar + Dynamic Island Pill */}
          <div className="relative z-10 shrink-0 flex items-center justify-between px-4 pt-2.5 pb-1.5 text-[10px] font-mono-num">
            <span className="font-bold text-white tracking-tight text-[11px]">{clockText}</span>

            {/* Dynamic Island with Front Camera Lens Reflection */}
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
              {/* Camera lens with tiny specular glint */}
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

          {/* Sticky High-Contrast App Header Bar (EVERY non-home tab) */}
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

          {/* Scrollable App Body (Always bounded cleanly between Header and Bottom Dock) */}
          <div className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain px-3.5 py-2.5 space-y-3">
            {tab === 'home' && (
              <>
                {/* Crisp Andean Weather + Balance Glassmorphic Widget */}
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

                {/* Glossy Squircle App Grid (100% Lucide Icons, Zero Emojis) */}
                <div className="grid grid-cols-4 gap-x-2 gap-y-3 pt-0.5">
                  <HomeAppIcon
                    label="GPS"
                    icon={MapPin}
                    gradient="bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600"
                    onClick={() => openTab('gps')}
                  />
                  <HomeAppIcon
                    label="Radio FM"
                    icon={Radio}
                    gradient="bg-gradient-to-br from-rose-400 via-pink-500 to-rose-700"
                    onClick={() => openTab('radio')}
                  />
                  <HomeAppIcon
                    label="Vehículos"
                    icon={Car}
                    gradient="bg-gradient-to-br from-amber-400 via-orange-500 to-amber-700"
                    onClick={() => openTab('cars')}
                  />
                  <HomeAppIcon
                    label="Carreras"
                    icon={Navigation}
                    gradient="bg-gradient-to-br from-emerald-400 via-teal-500 to-emerald-700"
                    onClick={() => openTab('gigs')}
                  />
                  <HomeAppIcon
                    label="Taller"
                    icon={Wrench}
                    gradient="bg-gradient-to-br from-cyan-400 via-sky-500 to-blue-700"
                    onClick={() => openTab('tuning')}
                  />
                  <HomeAppIcon
                    label="Eventos"
                    icon={PartyPopper}
                    gradient="bg-gradient-to-br from-orange-400 via-amber-500 to-red-600"
                    onClick={() => openTab('events')}
                  />
                  <HomeAppIcon
                    label="Claves 593"
                    icon={Hash}
                    gradient="bg-gradient-to-br from-fuchsia-400 via-purple-500 to-indigo-700"
                    onClick={() => openTab('codes')}
                  />
                  <HomeAppIcon
                    label="Hora"
                    icon={Clock}
                    gradient="bg-gradient-to-br from-indigo-400 via-violet-500 to-slate-700"
                    onClick={() => {
                      haptic(10);
                      onCycleTime();
                    }}
                  />
                  <HomeAppIcon
                    label="Cámara"
                    icon={Camera}
                    gradient="bg-gradient-to-br from-slate-400 via-slate-600 to-slate-800"
                    onClick={() => {
                      haptic(10);
                      onOpenPhoto();
                    }}
                  />
                  <HomeAppIcon
                    label="Cohete"
                    icon={Rocket}
                    gradient="bg-gradient-to-br from-yellow-400 via-amber-500 to-orange-600"
                    onClick={() => {
                      haptic(12);
                      onLaunchFirework?.();
                      onClose();
                    }}
                  />
                  <HomeAppIcon
                    label="Espuma"
                    icon={Sparkles}
                    gradient="bg-gradient-to-br from-violet-400 via-purple-500 to-fuchsia-600"
                    onClick={() => {
                      haptic(12);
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
                      haptic(12);
                      clipRecorder.toggle();
                      onClose();
                    }}
                  />
                </div>
              </>
            )}

            {tab === 'tuning' && (
              <div className="space-y-3">
                <div className="rounded-xl bg-white/[0.06] border border-white/10 p-2.5 space-y-2">
                  <div className="text-[10px] uppercase tracking-wider text-cyan-300 font-bold">Pintura Metálica</div>
                  <div className="grid grid-cols-5 gap-2">
                    {[0xfacc15, 0x0ea5e9, 0xef4444, 0x10b981, 0xa855f7].map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => {
                          haptic(10);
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
                    {[
                      ['Azul', 0x38bdf8],
                      ['Rosa', 0xec4899],
                      ['Verde', 0x22c55e],
                      ['Off', null],
                    ].map(([label, hex]) => (
                      <button
                        key={String(label)}
                        type="button"
                        onClick={() => {
                          haptic(10);
                          onTuneVehicle?.({ neonHex: hex as number | null });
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
                    haptic(12);
                    onTuneVehicle?.({ spoiler: true });
                  }}
                  className="w-full py-2.5 rounded-xl bg-cyan-500/25 border border-cyan-400/50 hover:bg-cyan-500/35 active:scale-[0.98] text-xs font-black text-cyan-100 transition"
                >
                  Instalar Alerón Deportivo
                </button>
              </div>
            )}

            {tab === 'codes' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-black/55 border border-white/15 font-mono-num text-base font-black tracking-widest text-amber-300">
                  <span>{dial || '593_'}</span>
                  <button
                    type="button"
                    onClick={() => setDial('')}
                    className="text-[11px] text-white/65 hover:text-white font-sans font-bold"
                  >
                    Borrar
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', '593', '0', 'OK'].map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        haptic(8);
                        if (k === 'OK') {
                          if (dial) {
                            onSecretCode?.(dial);
                            setDial('');
                            onClose();
                          }
                        } else if (k === '593') {
                          setDial('593');
                        } else if (dial.length < 6) {
                          setDial((prev) => prev + k);
                        }
                      }}
                      className={`py-2 rounded-xl text-xs font-black border active:scale-95 transition ${
                        k === 'OK'
                          ? 'bg-emerald-500/30 border-emerald-400 text-emerald-100'
                          : 'bg-white/10 border-white/15 hover:bg-white/20 text-white'
                      }`}
                    >
                      {k}
                    </button>
                  ))}
                </div>
                <div className="space-y-1.5 pt-1">
                  {Object.entries(SECRET_CODES).map(([code, info]) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => {
                        haptic(12);
                        onSecretCode?.(code);
                        onClose();
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-xl bg-white/[0.06] border border-white/10 hover:bg-white/15 flex items-center justify-between text-[11px] transition"
                    >
                      <span className="font-bold text-white">{info.name}</span>
                      <span className="font-mono-num text-amber-300 font-black">{code}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tab === 'events' && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    onSelectEvent?.('carnaval');
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl bg-purple-500/20 border border-purple-400/40 hover:bg-purple-500/30 transition"
                >
                  <div className="text-xs font-bold text-purple-200 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> Carnaval (Sin Chapa)
                  </div>
                  <div className="text-[10.5px] text-white/75 mt-0.5">Espuma y fiesta en las plazas</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSelectEvent?.('ano_viejo');
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl bg-orange-500/20 border border-orange-400/40 hover:bg-orange-500/30 transition"
                >
                  <div className="text-xs font-bold text-orange-200 flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5" /> Noche de Año Viejo
                  </div>
                  <div className="text-[10.5px] text-white/75 mt-0.5">Quema monigotes en Quito, Guayaquil y Cuenca</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSelectEvent?.('apagon');
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl bg-slate-700/45 border border-amber-400/40 hover:bg-slate-700/65 transition"
                >
                  <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5" /> Apagón Nacional (45s)
                  </div>
                  <div className="text-[10.5px] text-white/75 mt-0.5">Se va la luz en todo el país</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSelectEvent?.('none');
                    onClose();
                  }}
                  className="w-full text-center px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold transition"
                >
                  Volver a día normal
                </button>
              </div>
            )}

            {tab === 'gps' && (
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
                        haptic(10);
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
            )}

            {tab === 'cars' && (
              <div className="space-y-1.5">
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
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      haptic(10);
                      onSelectVehicle(id);
                      onClose();
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl border transition flex items-center gap-2.5 ${
                      hud.freeRoamVehicle === id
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
            )}

            {tab === 'radio' && (
              <div className="space-y-1.5">
                {RADIO_STATIONS.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      haptic(10);
                      onSelectRadio(st.id);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl border transition ${
                      hud.radio?.stationId === st.id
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
            )}

            {tab === 'gigs' && (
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
                <button
                  type="button"
                  onClick={() => {
                    onStartGig('taxi');
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl bg-amber-500/15 border border-amber-400/40 hover:bg-amber-500/25 transition"
                >
                  <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                    <Car className="w-3.5 h-3.5" /> Carrera de Taxi (+$45)
                  </div>
                  <div className="text-[10.5px] text-white/80">Lleva a un pasajero hasta el destino marcado.</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onStartGig('delivery');
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 hover:bg-emerald-500/25 transition"
                >
                  <div className="text-xs font-bold text-emerald-200 flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5" /> Delivery de Encebollado (+$35)
                  </div>
                  <div className="text-[10.5px] text-white/80">Entrega el pedido en el punto indicado.</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onStartGig('race');
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl bg-orange-500/15 border border-orange-400/40 hover:bg-orange-500/25 transition"
                >
                  <div className="text-xs font-bold text-orange-200 flex items-center gap-1.5">
                    <Flag className="w-3.5 h-3.5" /> Pique Callejero (+$65)
                  </div>
                  <div className="text-[10.5px] text-white/80">Sigue la baliza GPS hasta la meta.</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onStartGig('bus_route');
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl bg-sky-500/15 border border-sky-400/40 hover:bg-sky-500/25 transition"
                >
                  <div className="text-xs font-bold text-sky-200 flex items-center gap-1.5">
                    <Bus className="w-3.5 h-3.5" /> Ruta de Bus (+$75)
                  </div>
                  <div className="text-[10.5px] text-white/80">Recoge pasajeros en 2 paradas consecutivas.</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onStartGig('photo_quest');
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl bg-fuchsia-500/15 border border-fuchsia-400/40 hover:bg-fuchsia-500/25 transition"
                >
                  <div className="text-xs font-bold text-fuchsia-200 flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5" /> Reto Fotográfico (+$50)
                  </div>
                  <div className="text-[10.5px] text-white/80">Llega al punto GPS y toma una postal.</div>
                </button>
              </div>
            )}
          </div>

          {/* Always-Visible Smartphone Bottom Navigation Dock */}
          <div className="relative z-10 shrink-0 px-4 py-2 bg-black/75 backdrop-blur-md border-t border-white/15 flex items-center justify-between gap-2">
            {/* Left: Back button (returns to Home if in app, closes if on Home) */}
            <button
              type="button"
              onClick={() => {
                if (tab !== 'home') goHome();
                else {
                  haptic(10);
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

            {/* Center: Home Pill Bar */}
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

            {/* Right: Close button */}
            <button
              type="button"
              onClick={() => {
                haptic(10);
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
