import {
  Activity,
  ChevronRight,
  Gamepad2,
  Gauge,
  HelpCircle,
  Map as MapIcon,
  Monitor,
  MoreHorizontal,
  Music,
  Orbit,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sliders,
  Volume2,
  SunDim,
  Zap,
  Vibrate,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { DIFFICULTY_CONFIGS } from '../game/skinsAndShop';
import type { DifficultyId, SaveProgress } from '../game/types';
import { CassettePlayer } from './CassettePlayer';
import { HoldButton, Modal, SegmentedControl, Slider, Switch, uiTick } from './ui';

const DIFFICULTIES: DifficultyId[] = ['facil', 'normal', 'dificil'];

const QUALITY_OPTIONS: Array<{ value: SaveProgress['graphicsQuality']; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 'media', label: 'Media' },
  { value: 'alta', label: 'Alta' },
];

type TabId = 'juego' | 'pantalla' | 'musica' | 'mas';

const TABS: Array<{ id: TabId; label: string; icon: LucideIcon }> = [
  { id: 'juego', label: 'Juego', icon: Gamepad2 },
  { id: 'pantalla', label: 'Pantalla', icon: Monitor },
  { id: 'musica', label: 'Música', icon: Music },
  { id: 'mas', label: 'Más', icon: MoreHorizontal },
];

interface SettingsModalProps {
  open: boolean;
  save: SaveProgress;
  onUpdate: (patch: Partial<SaveProgress>) => void;
  onResetProgress: () => void;
  onOpenHelp: () => void;
  onOpenLegal: () => void;
  onClose: () => void;
}

function SectionTitle({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
  return (
    <p className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-widest text-[var(--ec-yellow)] mb-2">
      <Icon className="w-4 h-4" aria-hidden="true" />
      {children}
    </p>
  );
}

function LinkRow({ icon: Icon, label, description, onClick }: { icon: LucideIcon; label: string; description: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="settings-link"
      onClick={() => {
        uiTick();
        onClick();
      }}
    >
      <Icon className="w-6 h-6 shrink-0 text-[var(--ec-yellow)]" aria-hidden="true" />
      <span className="flex-1 min-w-0">
        <span className="block font-bold text-[15px] leading-tight">{label}</span>
        <span className="block text-[12px] text-white/60 leading-snug">{description}</span>
      </span>
      <ChevronRight className="w-5 h-5 shrink-0 text-white/50" aria-hidden="true" />
    </button>
  );
}

export function SettingsModal({ open, save, onUpdate, onResetProgress, onOpenHelp, onOpenLegal, onClose }: SettingsModalProps) {
  const [tab, setTab] = useState<TabId>('juego');

  return (
    <Modal open={open} onClose={onClose} title="Ajustes" icon={Settings} size="lg">
      <div className="settings-tabs" role="tablist" aria-label="Secciones de ajustes">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`settings-tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`settings-panel-${id}`}
            className="settings-tab"
            onClick={() => {
              uiTick();
              setTab(id);
            }}
          >
            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`settings-panel-${tab}`} aria-labelledby={`settings-tab-${tab}`} className="p-2">
        {tab === 'juego' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <section className="m-2 p-3 rounded-lg bg-white/5 border-2 border-white/10">
              <SectionTitle icon={Gauge}>Dificultad</SectionTitle>
              <SegmentedControl
                label="Dificultad"
                options={DIFFICULTIES.map((d) => ({ value: d, label: DIFFICULTY_CONFIGS[d].label }))}
                value={save.difficulty}
                onChange={(d) => {
                  uiTick();
                  onUpdate({ difficulty: d });
                }}
              />
              <p className="text-[12px] text-white/70 mt-2 leading-snug min-h-[2.5em]">
                {DIFFICULTY_CONFIGS[save.difficulty].subtitle}
              </p>
              <p className="text-[12px] text-white/45 mt-1">Se aplica al empezar o reintentar un nivel.</p>
            </section>
            <div className="space-y-1">
              <Switch
                icon={Vibrate}
                label="Vibración"
                description="El celular vibra al tocar botones y en los golpes."
                checked={save.hapticsEnabled}
                onChange={(v) => onUpdate({ hapticsEnabled: v })}
              />
              <Switch
                icon={MapIcon}
                label="Minimapa"
                description="Muestra la brújula con el mapa mientras juegas."
                checked={save.showMinimap}
                onChange={(v) => onUpdate({ showMinimap: v })}
              />
            </div>
          </div>
        )}

        {tab === 'pantalla' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <section className="m-2 p-3 rounded-lg bg-white/5 border-2 border-white/10">
                <SectionTitle icon={Sliders}>Calidad 3D</SectionTitle>
                <SegmentedControl
                  label="Calidad 3D"
                  options={QUALITY_OPTIONS}
                  value={save.graphicsQuality}
                  onChange={(q) => {
                    uiTick();
                    onUpdate({ graphicsQuality: q });
                  }}
                />
                <p className="text-[12px] text-white/65 mt-2 leading-snug">
                  Auto ajusta la calidad a tu celular. Baja a Media si el juego va lento.
                </p>
              </section>
              <Switch
                icon={Zap}
                label="Modo neón"
                description="Colores más vivos, como el filtro Neón del modo foto."
                checked={save.neonMode}
                onChange={(v) => onUpdate({ neonMode: v })}
              />
              <Switch
                icon={SunDim}
                label="Reducir destellos"
                description="Sirenas y luces fijas en vez de parpadear."
                checked={save.reduceFlashes}
                onChange={(v) => onUpdate({ reduceFlashes: v })}
              />
            </div>
            <div className="space-y-1">
              <Slider
                icon={Orbit}
                label="Sensibilidad de cámara"
                description="Velocidad de giro en cámara libre 360° y 1.ª persona."
                min={0.5}
                max={2}
                step={0.1}
                value={save.fpSensitivity}
                onChange={(v) => onUpdate({ fpSensitivity: v })}
                format={(v) => `${v.toFixed(1)}×`}
              />
              <Slider
                icon={Activity}
                label="Sacudida de cámara"
                description="Cuánto tiembla la pantalla en golpes y explosiones. 0% la apaga."
                min={0}
                max={1}
                step={0.1}
                value={save.shakeStrength}
                onChange={(v) => onUpdate({ shakeStrength: v })}
                format={(v) => `${Math.round(v * 100)}%`}
              />
            </div>
          </div>
        )}

        {tab === 'musica' && (
          <div className="p-2 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1">
              <Slider
                icon={Music}
                label="Volumen de música"
                description="Música y radio del carro."
                min={0}
                max={1}
                step={0.1}
                value={save.musicVolume}
                onChange={(v) => onUpdate({ musicVolume: v })}
                format={(v) => `${Math.round(v * 100)}%`}
              />
              <Slider
                icon={Volume2}
                label="Efectos y voces"
                description="Golpes, motores, ambiente y diálogos."
                min={0}
                max={1}
                step={0.1}
                value={save.sfxVolume}
                onChange={(v) => onUpdate({ sfxVolume: v })}
                format={(v) => `${Math.round(v * 100)}%`}
              />
            </div>
            <CassettePlayer />
          </div>
        )}

        {tab === 'mas' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-2">
            <div className="space-y-2">
              <LinkRow icon={HelpCircle} label="Cómo jugar" description="Controles, metas y trucos." onClick={onOpenHelp} />
              <LinkRow icon={ShieldCheck} label="Aviso legal" description="Sobre los personajes y hechos del juego." onClick={onOpenLegal} />
            </div>
            <div className="p-3 rounded-lg border-2 border-dashed border-[var(--ec-red)]/60 self-start">
              <p className="text-[12px] font-bold uppercase tracking-widest text-[var(--ec-red)] mb-0.5">Zona de peligro</p>
              <p className="text-[12px] text-white/65 mb-2">
                Borra capítulos, platica, skins, logros y tu pasaporte. No se puede deshacer.
              </p>
              <HoldButton
                icon={RotateCcw}
                label="Mantén para reiniciar"
                holdingLabel="Sigue presionando…"
                onConfirm={() => {
                  onResetProgress();
                  onClose();
                }}
              />
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
