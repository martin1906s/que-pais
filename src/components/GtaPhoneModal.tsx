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
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { clipRecorder, type ClipRecorderState } from '../game/clipRecorder';
import type { EcuadorEventKind } from '../game/engine/openWorldAttractions';
import { SECRET_CODES } from '../game/engine/openWorldChaos';
import { STREET_RACES, type StreetRaceDef } from '../game/engine/openWorldExtras';
import { WORLD_VENUES } from '../game/engine/openWorldLayout';
import type { EcuadorVehicleKind } from '../game/engine/openWorldTraffic';
import { RADIO_STATIONS, type RadioStationId } from '../game/radio';
import type { HudSnapshot, VenueTheme } from '../game/types';
import { Button } from './ui';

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

/** Colores planos del cartel: fondo y tinta que se lee encima. */
const TONES = {
  blue: ['#034ea2', '#ffffff'],
  red: ['#e31d1c', '#ffffff'],
  yellow: ['#ffd100', '#111111'],
  green: ['#1f9d55', '#ffffff'],
  orange: ['#f97316', '#111111'],
  purple: ['#6d28d9', '#ffffff'],
  cyan: ['#22d3ee', '#111111'],
  pink: ['#c2185b', '#ffffff'],
  sky: ['#7dd3fc', '#111111'],
  paper: ['#ffffff', '#111111'],
} as const;
type Tone = keyof typeof TONES;

const toneStyle = (tone: Tone): CSSProperties =>
  ({ '--tone': TONES[tone][0], '--tone-fg': TONES[tone][1] }) as CSSProperties;

const APP_META: Record<AppTab, { title: string; icon: LucideIcon; tone: Tone }> = {
  gps: { title: 'GPS Ecuador', icon: MapPin, tone: 'blue' },
  radio: { title: 'Radio FM 593', icon: Radio, tone: 'red' },
  cars: { title: 'Vehículos & Taxi', icon: Car, tone: 'yellow' },
  gigs: { title: 'Carreras & Chamba', icon: Navigation, tone: 'green' },
  tuning: { title: 'Taller & Tuneo', icon: Wrench, tone: 'cyan' },
  events: { title: 'Eventos 593', icon: PartyPopper, tone: 'orange' },
  codes: { title: 'Claves 593', icon: Hash, tone: 'purple' },
};

interface HomeAppIconProps {
  label: string;
  icon: LucideIcon;
  tone: Tone;
  onClick: () => void;
  badge?: string;
  pulse?: boolean;
}

/** Ícono de app como calcomanía pegada en la pantalla. */
function HomeAppIcon({ label, icon: Icon, tone, onClick, badge, pulse }: HomeAppIconProps) {
  return (
    <button type="button" onClick={onClick} className="phone-app" style={toneStyle(tone)}>
      <span className={`phone-app-icon ${pulse ? 'animate-pulse' : ''}`}>
        <Icon aria-hidden="true" />
        {badge && <span className="phone-app-badge">{badge}</span>}
      </span>
      <span className="phone-app-label">{label}</span>
    </button>
  );
}

interface PhoneRowProps {
  icon: LucideIcon;
  title: ReactNode;
  sub?: ReactNode;
  /** Dato a la derecha: premio, frecuencia, región… */
  meta?: ReactNode;
  tone: Tone;
  /** Color propio (emisoras); reemplaza el fondo del ícono. */
  color?: string;
  active?: boolean;
  dashed?: boolean;
  onClick: () => void;
}

/** Fila de lista compartida por todas las apps del celular. */
function PhoneRow({ icon: Icon, title, sub, meta, tone, color, active, dashed, onClick }: PhoneRowProps) {
  const style = color ? ({ '--tone': color, '--tone-fg': '#111111' } as CSSProperties) : toneStyle(tone);
  return (
    <button
      type="button"
      onClick={onClick}
      className={`phone-row ${active ? 'is-active' : ''} ${dashed ? 'is-dashed' : ''}`}
      style={style}
      aria-pressed={active}
    >
      <span className="phone-row-icon">
        <Icon aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="phone-row-title">{title}</span>
        {sub && <span className="phone-row-sub">{sub}</span>}
      </span>
      {meta && <span className="phone-row-meta">{meta}</span>}
    </button>
  );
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
  const [tab, setTab] = useState<Tab>('home');
  const [dial, setDial] = useState('');
  const [clipState, setClipState] = useState<ClipRecorderState>(() => clipRecorder.getState());
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });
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

  /** Ejecuta una acción del celular y lo guarda. */
  const act = (action: () => void, ms = 10) => {
    haptic(ms);
    action();
    onClose();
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
          haptic(8);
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
          onClick={() => act(() => {}, 16)}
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
                  <HomeAppIcon label="GPS" icon={MapPin} tone="blue" onClick={() => openTab('gps')} />
                  <HomeAppIcon label="Radio FM" icon={Radio} tone="red" onClick={() => openTab('radio')} />
                  <HomeAppIcon label="Vehículos" icon={Car} tone="yellow" onClick={() => openTab('cars')} />
                  <HomeAppIcon label="Carreras" icon={Navigation} tone="green" onClick={() => openTab('gigs')} />
                  <HomeAppIcon label="Taller" icon={Wrench} tone="cyan" onClick={() => openTab('tuning')} />
                  <HomeAppIcon label="Eventos" icon={PartyPopper} tone="orange" onClick={() => openTab('events')} />
                  <HomeAppIcon label="Claves 593" icon={Hash} tone="purple" onClick={() => openTab('codes')} />
                  <HomeAppIcon
                    label="Hora"
                    icon={Clock}
                    tone="sky"
                    onClick={() => {
                      haptic(10);
                      onCycleTime();
                    }}
                  />
                  <HomeAppIcon
                    label="Cámara"
                    icon={Camera}
                    tone="paper"
                    onClick={() => {
                      haptic(10);
                      onOpenPhoto();
                    }}
                  />
                  <HomeAppIcon label="Cohete" icon={Rocket} tone="yellow" onClick={() => act(() => onLaunchFirework?.(), 12)} />
                  <HomeAppIcon label="Espuma" icon={Sparkles} tone="pink" onClick={() => act(() => onSprayFoam?.(), 12)} />
                  <HomeAppIcon
                    label={clipState.recording ? `REC ${clipState.remainingSec}s` : 'Clip 15s'}
                    icon={clipState.recording ? Square : Video}
                    tone={clipState.recording ? 'red' : 'blue'}
                    badge={clipState.recording ? 'REC' : undefined}
                    pulse={clipState.recording}
                    onClick={() => act(() => clipRecorder.toggle(), 12)}
                  />
                </div>
              </>
            )}

            {tab === 'tuning' && (
              <>
                <div className="phone-card">
                  <div className="phone-label">Pintura metálica</div>
                  <div className="grid grid-cols-5 gap-2">
                    {[0xfacc15, 0x0ea5e9, 0xef4444, 0x10b981, 0xa855f7].map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => {
                          haptic(10);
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
                          haptic(10);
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
                    haptic(12);
                    onTuneVehicle?.({ spoiler: true });
                  }}
                >
                  Instalar alerón
                </Button>
              </>
            )}

            {tab === 'codes' && (
              <>
                <div className="flex items-center gap-2">
                  <span className="hud-led flex-1 !text-[20px] tracking-widest">{dial || '593_'}</span>
                  <button type="button" onClick={() => setDial('')} className="poster-btn poster-btn-paper h-11 px-3 text-[13px]">
                    Borrar
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2">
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
                      className={`poster-btn h-11 text-[18px] ${k === 'OK' ? 'poster-btn-green' : k === '593' ? 'poster-btn-yellow' : 'poster-btn-paper'}`}
                    >
                      {k}
                    </button>
                  ))}
                </div>
                <div className="space-y-2">
                  {Object.entries(SECRET_CODES).map(([code, info]) => (
                    <PhoneRow
                      key={code}
                      icon={Hash}
                      tone="purple"
                      title={info.name}
                      meta={code}
                      onClick={() => act(() => onSecretCode?.(code), 12)}
                    />
                  ))}
                </div>
              </>
            )}

            {tab === 'events' && (
              <div className="space-y-2">
                <PhoneRow
                  icon={Sparkles}
                  tone="purple"
                  title="Carnaval (sin chapa)"
                  sub="Espuma y fiesta en las plazas"
                  onClick={() => act(() => onSelectEvent?.('carnaval'))}
                />
                <PhoneRow
                  icon={Flame}
                  tone="orange"
                  title="Noche de Año Viejo"
                  sub="Quema monigotes en Quito, Guayaquil y Cuenca"
                  onClick={() => act(() => onSelectEvent?.('ano_viejo'))}
                />
                <PhoneRow
                  icon={Zap}
                  tone="yellow"
                  title="Apagón nacional (45s)"
                  sub="Se va la luz en todo el país"
                  onClick={() => act(() => onSelectEvent?.('apagon'))}
                />
                <Button variant="secondary" size="sm" icon={Sun} fullWidth onClick={() => act(() => onSelectEvent?.('none'))}>
                  Volver a día normal
                </Button>
              </div>
            )}

            {tab === 'gps' && (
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
            )}

            {tab === 'cars' && (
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
                    active={hud.freeRoamVehicle === id}
                    meta={hud.freeRoamVehicle === id ? 'En uso' : undefined}
                    onClick={() => act(() => onSelectVehicle(id))}
                  />
                ))}
              </div>
            )}

            {tab === 'radio' && (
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
                    active={hud.radio?.stationId === st.id}
                    onClick={() => {
                      haptic(10);
                      onSelectRadio(st.id);
                    }}
                  />
                ))}
              </div>
            )}

            {tab === 'gigs' && (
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
            )}
          </div>

          {/* Barra inferior de navegación */}
          <div className="relative z-10 shrink-0 flex items-center gap-3 px-3 py-1.5 bg-[#111] border-t-2 border-[#111]">
            <button
              type="button"
              onClick={() => {
                if (tab !== 'home') goHome();
                else act(() => {});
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
              onClick={() => act(() => {})}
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
