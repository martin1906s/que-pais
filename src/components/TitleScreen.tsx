import { Calendar, Flame, Layers, Music, Play, Settings, ShieldCheck, ShoppingBag, Sliders, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ERAS } from '../game/eras';
import { historicalAudio, type AudioPlaybackState } from '../game/historicalAudio';
import { DIFFICULTY_CONFIGS } from '../game/skinsAndShop';
import type { DifficultyId, SaveProgress } from '../game/types';

interface TitleScreenProps {
  save: SaveProgress;
  onStart: (eraIndex: number) => void;
  onStartEndless: () => void;
  onStartDaily: () => void;
  onOpenEpisodes: () => void;
  onOpenShop: () => void;
  onOpenAchievements: () => void;
  onOpenSettings: () => void;
  onSelectDifficulty: (difficulty: DifficultyId) => void;
  onCycleGraphics: () => void;
  onOpenLegal: () => void;
}

export function TitleScreen({
  save,
  onStart,
  onStartEndless,
  onStartDaily,
  onOpenEpisodes,
  onOpenShop,
  onOpenAchievements,
  onOpenSettings,
  onSelectDifficulty,
  onCycleGraphics,
  onOpenLegal,
}: TitleScreenProps) {
  const [audioState, setAudioState] = useState<AudioPlaybackState>(() =>
    historicalAudio.getState(),
  );
  const difficulties: DifficultyId[] = ['facil', 'normal', 'dificil'];
  const continueIndex = Math.min(save.highestEraIndex, ERAS.length - 1);

  useEffect(() => historicalAudio.subscribe(setAudioState), []);

  const qualityLabel =
    save.graphicsQuality === 'alta'
      ? 'Alta'
      : save.graphicsQuality === 'media'
        ? 'Media'
        : 'Auto';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between safe-hud">
      {/* Subtle left gradient scrim so the live 3D Palace fills the screen unobstructed */}
      <div
        className="fixed inset-y-0 left-0 w-[72%] max-w-[460px] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(6,10,20,0.82) 0%, rgba(6,10,20,0.38) 68%, rgba(6,10,20,0) 100%)',
        }}
      />

      {/* Top-Right: Tiny Floating Utility Pills */}
      <div className="relative z-10 self-end flex items-center gap-1.5 pointer-events-auto">
        <button
          type="button"
          onClick={onCycleGraphics}
          className="game-btn game-btn-dark text-[11px] px-3 h-8"
          aria-label="Calidad gráfica"
        >
          <Sliders className="w-3.5 h-3.5 text-sky-300" />
          <span>3D: {qualityLabel}</span>
        </button>

        <button
          type="button"
          onClick={() => historicalAudio.toggleAnthem()}
          className={`game-btn w-8 h-8 p-0 ${
            audioState.anthemPlaying ? 'game-btn-gold' : 'game-btn-dark'
          }`}
          aria-label="Música"
        >
          <Music className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onOpenAchievements}
          className="game-btn game-btn-dark w-8 h-8 p-0"
          aria-label="Logros"
        >
          <Trophy className="w-3.5 h-3.5 text-amber-400" />
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="game-btn game-btn-dark w-8 h-8 p-0"
          aria-label="Ajustes"
        >
          <Settings className="w-3.5 h-3.5 text-slate-200" />
        </button>

        <button
          type="button"
          onClick={onOpenLegal}
          className="game-btn game-btn-dark w-8 h-8 p-0"
          aria-label="Aviso legal"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
        </button>
      </div>

      {/* Left-Anchored Floating Hero Title & Actions */}
      <div className="relative z-10 my-auto max-w-sm pointer-events-auto">
        <div className="flex w-24 h-1 rounded-full overflow-hidden mb-2.5 shadow">
          <span className="flex-[2] bg-amber-400" />
          <span className="flex-1 bg-blue-600" />
          <span className="flex-1 bg-red-600" />
        </div>

        <h1 className="font-game text-3xl sm:text-5xl font-black text-white leading-[0.95] tracking-tight hud-shadow">
          ¡QUÉ PAÍS!
          <span className="block text-amber-400">ECUADOR 3D</span>
        </h1>

        <div className="mt-4 flex flex-col gap-2 max-w-[280px]">
          <button
            type="button"
            data-start="true"
            onClick={() => onStart(continueIndex)}
            className="game-btn game-btn-gold w-full text-base sm:text-lg py-2.5 uppercase tracking-wider"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>{continueIndex > 0 ? 'Continuar' : 'Jugar'}</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenEpisodes}
              className="game-btn game-btn-dark text-xs sm:text-sm py-2"
            >
              <Layers className="w-4 h-4 text-sky-300" />
              <span>Capítulos</span>
            </button>

            <button
              type="button"
              onClick={onOpenShop}
              className="game-btn game-btn-blue text-xs sm:text-sm py-2"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>${save.walletPlatica}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onStartEndless}
              className="game-btn game-btn-crimson text-[11px] sm:text-xs py-2 uppercase"
            >
              <Flame className="w-3.5 h-3.5" />
              <span>Infinito{save.endlessBestWave > 1 ? ` · ${save.endlessBestWave}` : ''}</span>
            </button>
            <button
              type="button"
              onClick={onStartDaily}
              className="game-btn game-btn-emerald text-[11px] sm:text-xs py-2 uppercase"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Reto Diario</span>
            </button>
          </div>
        </div>

        {/* Minimal Floating Difficulty Selector */}
        <div className="mt-3.5 inline-flex items-center gap-1 floating-glass p-1 rounded-full">
          {difficulties.map((d) => {
            const active = save.difficulty === d;
            return (
              <button
                key={d}
                type="button"
                onClick={() => onSelectDifficulty(d)}
                className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                  active ? 'bg-amber-400 text-slate-950' : 'text-slate-200 hover:text-white'
                }`}
              >
                {DIFFICULTY_CONFIGS[d].label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tiny Bottom-Left Credit Tag */}
      <div className="relative z-10 text-[10px] font-medium text-white/60 hud-shadow">
        Ficción histórica y sátira · {ERAS.length} lugares · {save.foundRelics.length} reliquias
      </div>
    </div>
  );
}
