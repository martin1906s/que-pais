import { Activity, Gauge, Map as MapIcon, Music, Orbit, Play, RotateCcw, Settings, Square, SunDim, Vibrate } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ECUADOR_TRACKS, historicalAudio, type AudioPlaybackState } from '../game/historicalAudio';
import { DIFFICULTY_CONFIGS } from '../game/skinsAndShop';
import type { DifficultyId, SaveProgress } from '../game/types';
import { HoldButton, Modal, SegmentedControl, Slider, Switch, uiTick } from './ui';

const DIFFICULTIES: DifficultyId[] = ['facil', 'normal', 'dificil'];

interface SettingsModalProps {
  open: boolean;
  save: SaveProgress;
  onUpdate: (patch: Partial<SaveProgress>) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export function SettingsModal({ open, save, onUpdate, onResetProgress, onClose }: SettingsModalProps) {
  const [audioState, setAudioState] = useState<AudioPlaybackState>(() => historicalAudio.getState());

  useEffect(() => historicalAudio.subscribe(setAudioState), []);

  return (
    <Modal open={open} onClose={onClose} title="Ajustes" icon={Settings} size="lg">
      <div className="grid grid-cols-1 sm:grid-cols-[1.25fr_1fr] gap-2 p-2">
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
          description="Muestra el mapa circular mientras juegas."
          checked={save.showMinimap}
          onChange={(v) => onUpdate({ showMinimap: v })}
        />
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
        <Switch
          icon={SunDim}
          label="Reducir destellos"
          description="Sirenas y luces fijas en vez de parpadear."
          checked={save.reduceFlashes}
          onChange={(v) => onUpdate({ reduceFlashes: v })}
        />

        <section className="mx-2 mt-2 p-3 rounded-lg bg-white/5 border-2 border-white/10" aria-labelledby="settings-music">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p id="settings-music" className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-widest text-[var(--ec-yellow)]">
              <Music className="w-4 h-4" aria-hidden="true" />
              Música Ecuatoriana
            </p>
            <button
              type="button"
              onClick={() => {
                uiTick();
                historicalAudio.toggleAnthem();
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold uppercase tracking-wider border transition ${
                audioState.anthemPlaying
                  ? 'bg-rose-600/90 border-rose-400 text-white'
                  : 'bg-amber-400/20 border-amber-400/60 text-amber-200 hover:bg-amber-400/30'
              }`}
            >
              {audioState.anthemPlaying ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              {audioState.anthemPlaying ? 'Detener' : 'Reproducir'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {ECUADOR_TRACKS.map((track) => {
              const selected = audioState.currentTrackId === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => {
                    uiTick();
                    void historicalAudio.playTrack(track.id);
                  }}
                  className={`text-left px-2.5 py-1.5 rounded-md border text-[11px] transition ${
                    selected
                      ? 'bg-[var(--ec-yellow)]/20 border-[var(--ec-yellow)] text-white'
                      : 'bg-black/30 border-white/10 text-white/75 hover:border-white/30'
                  }`}
                >
                  <div className="font-bold leading-tight truncate">{track.shortLabel}</div>
                  <div className="text-[10px] text-white/55 truncate">{track.genre}</div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <div className="flex flex-col">
      <section className="m-2 p-3 rounded-lg bg-white/5 border-2 border-white/10" aria-labelledby="settings-difficulty">
        <p id="settings-difficulty" className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-widest text-[var(--ec-yellow)] mb-2">
          <Gauge className="w-4 h-4" aria-hidden="true" />
          Dificultad
        </p>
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

      <div className="m-2 p-3 rounded-lg border-2 border-dashed border-[var(--ec-red)]/60 self-start">
        <p className="text-[12px] font-bold uppercase tracking-widest text-[var(--ec-red)] mb-0.5">Zona de peligro</p>
        <p className="text-[12px] text-white/65 mb-2">
          Borra capítulos, platica, skins y logros. No se puede deshacer.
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
      </div>
    </Modal>
  );
}
