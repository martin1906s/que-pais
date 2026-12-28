import {
  BatteryFull,
  Bike,
  Bus,
  Camera,
  Car,
  ChevronLeft,
  Clock,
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
  Ship,
  Signal,
  Sparkles,
  Square,
  Truck,
  Video,
  Wifi,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { clipRecorder, type ClipRecorderState } from '../game/clipRecorder';
import type { EcuadorEventKind } from '../game/engine/openWorldAttractions';
import { SECRET_CODES } from '../game/engine/openWorldChaos';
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
  onSelectEvent?: (event: EcuadorEventKind) => void;
  onSecretCode?: (code: string) => void;
  onCycleTime: () => void;
  onOpenPhoto: () => void;
}

type Tab = 'home' | 'gps' | 'radio' | 'cars' | 'gigs' | 'events' | 'codes';

export function GtaPhoneModal({
  open,
  hud,
  onClose,
  onFastTravel,
  onSelectVehicle,
  onSelectRadio,
  onStartGig,
  onSelectEvent,
  onSecretCode,
  onCycleTime,
  onOpenPhoto,
}: GtaPhoneModalProps) {
  const [tab, setTab] = useState<Tab>('home');
  const [dial, setDial] = useState('');
  const [clipState, setClipState] = useState<ClipRecorderState>(() => clipRecorder.getState());

  useEffect(() => clipRecorder.subscribe(setClipState), []);

  if (!open) return null;

  const visited = new Set(hud.openWorld?.visited ?? []);

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-auto flex items-end justify-end p-3 sm:p-5 bg-black/25"
      onClick={onClose}
    >
      <div
        className="relative w-[292px] sm:w-[316px] max-h-[84vh] rounded-[42px] p-[9px] bg-gradient-to-b from-slate-600 via-slate-800 to-slate-900 shadow-[0_24px_60px_rgba(0,0,0,0.85)] border border-white/25 flex flex-col"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Celular ECU"
      >
        {/* Inner glass screen */}
        <div className="rounded-[34px] bg-gradient-to-b from-[#0b1936] via-[#0f172a] to-[#080d1a] text-white flex flex-col overflow-hidden flex-1 min-h-[430px] border border-black/80">
          {/* Realistic Top Status Bar + Dynamic Island */}
          <div className="relative flex items-center justify-between px-5 pt-2.5 pb-2 text-[11px] font-mono-num">
            <span className="font-bold text-white tracking-tight">
              {hud.timeOfDay?.clockText ?? '10:30'}
            </span>
            <div className="absolute left-1/2 -translate-x-1/2 top-2 w-20 h-5 rounded-full bg-black border border-white/10 flex items-center justify-end pr-2">
              <span className="w-2 h-2 rounded-full bg-sky-900 border border-sky-400/40" />
            </div>
            <div className="flex items-center gap-1.5 text-white/90">
              <Signal className="w-3 h-3" />
              <Wifi className="w-3 h-3" />
              <BatteryFull className="w-4 h-4 text-emerald-400" />
              <button
                type="button"
                onClick={onClose}
                className="ml-0.5 p-0.5 rounded-full bg-white/10 hover:bg-white/20"
                aria-label="Cerrar celular"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

        {/* Screen content */}
        <div className="p-3 overflow-y-auto flex-1 space-y-2.5">
          {tab === 'home' && (
            <>
              <div className="rounded-xl bg-gradient-to-br from-amber-500/20 via-blue-600/20 to-rose-600/20 border border-white/15 p-2.5">
                <div className="text-[10px] uppercase tracking-widest text-amber-300 font-bold">
                  {hud.timeOfDay?.label ?? 'Día'} · {hud.timeOfDay?.weatherText ?? hud.weatherLabel}
                </div>
                <div className="text-sm font-black truncate mt-0.5">{hud.locationLabel}</div>
                {hud.activeGig && (
                  <div className="mt-1.5 text-[11px] text-emerald-300 font-bold">
                    ★ Encargo activo: {hud.activeGig.title} ({hud.activeGig.distanceM} m)
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setTab('gps')}
                  className="flex flex-col items-center gap-1 p-2.5 rounded-2xl bg-sky-500/20 border border-sky-400/40 hover:bg-sky-500/30"
                >
                  <MapPin className="w-5 h-5 text-sky-300" />
                  <span className="text-[11px] font-bold">GPS</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('cars')}
                  className="flex flex-col items-center gap-1 p-2.5 rounded-2xl bg-amber-500/20 border border-amber-400/40 hover:bg-amber-500/30"
                >
                  <Car className="w-5 h-5 text-amber-300" />
                  <span className="text-[11px] font-bold">Taxi/Auto</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('radio')}
                  className="flex flex-col items-center gap-1 p-2.5 rounded-2xl bg-rose-500/20 border border-rose-400/40 hover:bg-rose-500/30"
                >
                  <Radio className="w-5 h-5 text-rose-300" />
                  <span className="text-[11px] font-bold">Radio FM</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('gigs')}
                  className="flex flex-col items-center gap-1 p-2.5 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 hover:bg-emerald-500/30"
                >
                  <Navigation className="w-5 h-5 text-emerald-300" />
                  <span className="text-[11px] font-bold">Encargos</span>
                </button>
                <button
                  type="button"
                  onClick={onCycleTime}
                  className="flex flex-col items-center gap-1 p-2.5 rounded-2xl bg-indigo-500/20 border border-indigo-400/40 hover:bg-indigo-500/30"
                >
                  <Clock className="w-5 h-5 text-indigo-300" />
                  <span className="text-[11px] font-bold">Hora</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPhoto();
                  }}
                  className="flex flex-col items-center gap-1 p-2.5 rounded-2xl bg-fuchsia-500/20 border border-fuchsia-400/40 hover:bg-fuchsia-500/30"
                >
                  <Camera className="w-5 h-5 text-fuchsia-300" />
                  <span className="text-[11px] font-bold">Selfie</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('events')}
                  className="col-span-2 flex items-center justify-center gap-1.5 py-2 rounded-2xl bg-gradient-to-r from-amber-500/20 via-rose-500/20 to-purple-500/20 border border-amber-400/40 hover:brightness-125 text-xs font-black text-amber-200"
                >
                  <PartyPopper className="w-4 h-4 text-amber-300" />
                  <span>Eventos</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('codes')}
                  className="col-span-1 flex items-center justify-center gap-1 py-2 rounded-2xl bg-rose-500/20 border border-rose-400/40 hover:bg-rose-500/30 text-xs font-black text-rose-200"
                >
                  <Hash className="w-3.5 h-3.5" />
                  <span>593</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clipRecorder.toggle();
                    onClose();
                  }}
                  className={`col-span-3 flex items-center justify-center gap-2 py-2 rounded-2xl border text-xs font-black ${
                    clipState.recording
                      ? 'bg-rose-600/35 border-rose-400 text-rose-200 animate-pulse'
                      : 'bg-sky-500/20 border-sky-400/40 hover:bg-sky-500/30 text-sky-200'
                  }`}
                >
                  {clipState.recording ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>Detener Clip ({clipState.remainingSec}s)</span>
                    </>
                  ) : (
                    <>
                      <Video className="w-4 h-4" />
                      <span>Grabar Clip 15s</span>
                    </>
                  )}
                </button>
              </div>
            </>
          )}

          {tab === 'codes' && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-rose-300 uppercase flex items-center gap-1.5">
                <Hash className="w-3.5 h-3.5" /> Códigos Secretos 593
              </div>
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-900 border border-white/15 font-mono-num text-base font-black tracking-widest text-amber-300">
                <span>{dial || '593_'}</span>
                <button
                  type="button"
                  onClick={() => setDial('')}
                  className="text-[11px] text-white/60 hover:text-white"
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
                    className={`py-2 rounded-xl text-xs font-black border ${
                      k === 'OK'
                        ? 'bg-emerald-500/30 border-emerald-400 text-emerald-200'
                        : 'bg-white/10 border-white/15 hover:bg-white/20'
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>
              <div className="space-y-1 pt-1">
                {Object.entries(SECRET_CODES).map(([code, info]) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => {
                      onSecretCode?.(code);
                      onClose();
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/15 flex items-center justify-between text-[11px]"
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
              <div className="text-xs font-bold text-amber-300 uppercase">Calendario Ecuatoriano</div>
              <button
                type="button"
                onClick={() => {
                  onSelectEvent?.('carnaval');
                  onClose();
                }}
                className="w-full text-left px-3 py-2 rounded-xl bg-purple-500/20 border border-purple-400/40 hover:bg-purple-500/30"
              >
                <div className="text-xs font-bold text-purple-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> Carnaval (Sin Chapa)
                </div>
                <div className="text-[10px] text-white/75">Espuma y fiesta en las plazas</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectEvent?.('ano_viejo');
                  onClose();
                }}
                className="w-full text-left px-3 py-2 rounded-xl bg-orange-500/20 border border-orange-400/40 hover:bg-orange-500/30"
              >
                <div className="text-xs font-bold text-orange-300 flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5" /> Noche de Año Viejo
                </div>
                <div className="text-[10px] text-white/75">Quema monigotes en Quito, Guayaquil y Cuenca</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectEvent?.('apagon');
                  onClose();
                }}
                className="w-full text-left px-3 py-2 rounded-xl bg-slate-700/40 border border-amber-400/40 hover:bg-slate-700/60"
              >
                <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5" /> Apagón Nacional (45s)
                </div>
                <div className="text-[10px] text-white/75">Se va la luz en todo el país</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectEvent?.('none');
                  onClose();
                }}
                className="w-full text-center px-3 py-1.5 rounded-xl bg-white/10 text-xs font-bold"
              >
                Volver a día normal
              </button>
            </div>
          )}

          {tab === 'gps' && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-sky-300 uppercase">Viaje Rápido · Ecuador</div>
              {WORLD_VENUES.map((v) => {
                const unlocked = visited.has(v.id);
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      onFastTravel(v.id);
                      onClose();
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs flex items-center justify-between border ${
                      unlocked
                        ? 'bg-white/10 border-white/15 hover:bg-white/20'
                        : 'bg-white/5 border-white/5 text-white/60 hover:bg-white/10'
                    }`}
                  >
                    <span className="truncate font-semibold">{v.name}</span>
                    <span className="text-[10px] uppercase text-amber-300 shrink-0 ml-2">{v.region}</span>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'cars' && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-amber-300 uppercase">Pedir Vehículo / Taxi</div>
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
                    onSelectVehicle(id);
                    onClose();
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl border transition flex items-center gap-2.5 ${
                    hud.freeRoamVehicle === id
                      ? 'bg-amber-400/25 border-amber-300'
                      : 'bg-white/5 border-white/10 hover:bg-white/15'
                  }`}
                >
                  <Icon className="w-4 h-4 text-amber-300 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold">{title}</div>
                    <div className="text-[10px] text-white/65">{sub}</div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {tab === 'radio' && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-rose-300 uppercase">Emisoras del Ecuador</div>
              {RADIO_STATIONS.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onSelectRadio(st.id)}
                  className={`w-full text-left px-3 py-2 rounded-xl border transition ${
                    hud.radio?.stationId === st.id
                      ? 'bg-white/20 border-amber-300'
                      : 'bg-white/5 border-white/10 hover:bg-white/15'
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
              <div className="text-xs font-bold text-emerald-300 uppercase">Encargos Callejeros (+Platica)</div>
              <button
                type="button"
                onClick={() => {
                  onStartGig('taxi');
                  onClose();
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl bg-amber-500/15 border border-amber-400/40 hover:bg-amber-500/25"
              >
                <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <Car className="w-3.5 h-3.5" /> Carrera de Taxi (+$45)
                </div>
                <div className="text-[11px] text-white/80">
                  Lleva a un pasajero hasta el destino marcado.
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  onStartGig('delivery');
                  onClose();
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 hover:bg-emerald-500/25"
              >
                <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5" /> Delivery de Encebollado (+$35)
                </div>
                <div className="text-[11px] text-white/80">
                  Entrega el pedido en el punto indicado.
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  onStartGig('race');
                  onClose();
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl bg-orange-500/15 border border-orange-400/40 hover:bg-orange-500/25"
              >
                <div className="text-xs font-bold text-orange-300 flex items-center gap-1.5">
                  <Flag className="w-3.5 h-3.5" /> Pique Callejero (+$65)
                </div>
                <div className="text-[11px] text-white/80">
                  Sigue la baliza GPS hasta la meta.
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  onStartGig('bus_route');
                  onClose();
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl bg-sky-500/15 border border-sky-400/40 hover:bg-sky-500/25"
              >
                <div className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                  <Bus className="w-3.5 h-3.5" /> Ruta de Bus (+$75)
                </div>
                <div className="text-[11px] text-white/80">
                  Recoge pasajeros en 2 paradas consecutivas.
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  onStartGig('photo_quest');
                  onClose();
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl bg-fuchsia-500/15 border border-fuchsia-400/40 hover:bg-fuchsia-500/25"
              >
                <div className="text-xs font-bold text-fuchsia-300 flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5" /> Reto Fotográfico (+$50)
                </div>
                <div className="text-[11px] text-white/80">
                  Llega al punto GPS y toma una postal.
                </div>
              </button>
            </div>
          )}
        </div>

        {/* Realistic bottom home bar */}
        <div className="px-4 py-2.5 bg-black/50 backdrop-blur border-t border-white/10 flex flex-col items-center gap-1.5">
          {tab !== 'home' && (
            <button
              type="button"
              onClick={() => setTab('home')}
              className="flex items-center gap-1 px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Inicio</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => (tab === 'home' ? onClose() : setTab('home'))}
            className="w-24 h-1.5 rounded-full bg-white/40 hover:bg-white/70 transition-colors"
            aria-label="Barra de inicio"
          />
        </div>
        </div>
      </div>
    </div>
  );
}
