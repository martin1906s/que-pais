import { Crosshair, Map as MapIcon, RotateCcw, Settings, Vibrate } from 'lucide-react';
import type { SaveProgress } from '../game/types';
import { HoldButton, Modal, Slider, Switch } from './ui';

interface SettingsModalProps {
  open: boolean;
  save: SaveProgress;
  onUpdate: (patch: Partial<SaveProgress>) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export function SettingsModal({ open, save, onUpdate, onResetProgress, onClose }: SettingsModalProps) {
  return (
    <Modal open={open} onClose={onClose} title="Ajustes" icon={Settings} size="lg">
      <div className="grid grid-cols-1 sm:grid-cols-[1.4fr_1fr] gap-2 p-2">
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
          icon={Crosshair}
          label="Sensibilidad en 1ª persona"
          description="Qué tan rápido gira la cámara al deslizar."
          min={0.5}
          max={2}
          step={0.1}
          value={save.fpSensitivity}
          onChange={(v) => onUpdate({ fpSensitivity: v })}
          format={(v) => `${v.toFixed(1)}×`}
        />
      </div>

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
    </Modal>
  );
}
