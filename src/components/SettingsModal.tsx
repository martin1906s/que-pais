import { RotateCcw, Settings, X } from 'lucide-react';
import { useState } from 'react';
import type { SaveProgress } from '../game/types';

interface SettingsModalProps {
  open: boolean;
  save: SaveProgress;
  onUpdate: (patch: Partial<SaveProgress>) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export function SettingsModal({ open, save, onUpdate, onResetProgress, onClose }: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85" onClick={onClose}>
      <div className="game-panel w-full max-w-md p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-sky-300" />
            <h2 className="font-game text-lg font-black text-white">Ajustes</h2>
          </div>
          <button type="button" onClick={onClose} className="game-btn game-btn-dark w-8 h-8 p-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5 text-xs sm:text-sm">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-200">Vibración háptica</span>
            <button
              type="button"
              onClick={() => onUpdate({ hapticsEnabled: !save.hapticsEnabled })}
              className={`game-btn text-xs px-3.5 py-1 ${save.hapticsEnabled ? 'game-btn-emerald' : 'game-btn-dark'}`}
            >
              {save.hapticsEnabled ? 'Activada' : 'Apagada'}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-200">Minimapa circular</span>
            <button
              type="button"
              onClick={() => onUpdate({ showMinimap: !save.showMinimap })}
              className={`game-btn text-xs px-3.5 py-1 ${save.showMinimap ? 'game-btn-emerald' : 'game-btn-dark'}`}
            >
              {save.showMinimap ? 'Visible' : 'Oculto'}
            </button>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200">Sensibilidad 1ª persona</span>
              <span className="font-mono-num font-bold text-amber-300">{save.fpSensitivity.toFixed(1)}×</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="2.0"
              step="0.1"
              value={save.fpSensitivity}
              onChange={(e) => onUpdate({ fpSensitivity: parseFloat(e.target.value) })}
              className="w-full accent-amber-400"
            />
          </div>

          <div className="pt-3 border-t border-white/10">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="game-btn game-btn-dark text-xs px-4 py-1.5 text-rose-300"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reiniciar progreso</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                    onClose();
                  }}
                  className="game-btn game-btn-crimson text-xs px-4 py-1.5"
                >
                  Confirmar borrado
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="game-btn game-btn-dark text-xs px-3 py-1.5"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
