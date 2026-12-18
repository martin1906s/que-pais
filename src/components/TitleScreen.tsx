import { Calendar, Flame, Layers, Music, Play, Settings, ShieldCheck, ShoppingBag, Sliders, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ERAS } from '../game/eras';
import { historicalAudio, type AudioPlaybackState } from '../game/historicalAudio';
import { DIFFICULTY_CONFIGS } from '../game/skinsAndShop';
import { FUN_FACTS, pickTagline } from '../game/titleCopy';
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
  const [tagline] = useState(pickTagline);
  const difficulties: DifficultyId[] = ['facil', 'normal', 'dificil'];
  const continueIndex = Math.min(save.highestEraIndex, ERAS.length - 1);

  useEffect(() => historicalAudio.subscribe(setAudioState), []);

  const qualityLabel =
    save.graphicsQuality === 'alta'
      ? 'Alta'
      : save.graphicsQuality === 'media'
        ? 'Media'
        : 'Auto';

  // La cinta se duplica para que el bucle de la animación no tenga saltos.
  const news = [...FUN_FACTS, ...FUN_FACTS];

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex safe-hud">
      {/* Velo a la izquierda para leer el texto sobre el Palacio en 3D */}
      <div
        className="fixed inset-y-0 left-0 w-[78%] max-w-[520px] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(8,8,10,0.86) 0%, rgba(8,8,10,0.5) 62%, rgba(8,8,10,0) 100%)',
        }}
      />

      <div className="relative z-10 flex-1 min-w-0 min-h-0">
      {/* Utilidades arriba a la derecha (flotan: no restan altura a la portada) */}
      <div className="absolute top-0 right-0 flex items-center gap-2 pointer-events-auto">
        <button
          type="button"
          onClick={onCycleGraphics}
          className="poster-btn poster-btn-dark text-[15px] px-3.5 h-11"
          aria-label="Calidad gráfica"
        >
          <Sliders className="w-5 h-5 text-[var(--ec-yellow)]" />
          <span>3D: {qualityLabel}</span>
        </button>
        <button
          type="button"
          onClick={() => historicalAudio.toggleAnthem()}
          className={`poster-btn w-11 h-11 p-0 ${
            audioState.anthemPlaying ? 'poster-btn-yellow' : 'poster-btn-dark'
          }`}
          aria-label="Música"
          aria-pressed={audioState.anthemPlaying}
        >
          <Music className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={onOpenAchievements}
          className="poster-btn poster-btn-dark w-11 h-11 p-0"
          aria-label="Logros"
        >
          <Trophy className="w-5 h-5 text-[var(--ec-yellow)]" />
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="poster-btn poster-btn-dark w-11 h-11 p-0"
          aria-label="Ajustes"
        >
          <Settings className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={onOpenLegal}
          className="poster-btn poster-btn-dark w-11 h-11 p-0"
          aria-label="Aviso legal"
        >
          <ShieldCheck className="w-5 h-5" />
        </button>
      </div>

      {/* Portada: titular, frase y acciones */}
      <div className="h-full flex flex-col justify-center max-w-[380px] pointer-events-auto">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-white/85">
          <span className="bg-[var(--ec-red)] text-white px-1.5 py-0.5 rounded-sm">Aventura 3D</span>
          <span className="hud-shadow">
            {ERAS.length} lugares · {save.foundRelics.length} reliquias
          </span>
        </div>

        <h1 className="mt-1.5 leading-none">
          <span className="block font-headline poster-title text-[52px] sm:text-[64px] [@media(max-height:380px)]:text-[44px] uppercase leading-[0.92]">
            ¡Qué País!
          </span>
          <span className="sticker font-headline uppercase text-[20px] sm:text-[24px] [@media(max-height:380px)]:text-[18px] leading-none px-2 pt-1 pb-0.5 mt-1 -rotate-2">
            Ecuador 3D
          </span>
        </h1>

        <div
          className="tricolor shrink-0 w-28 h-1.5 mt-2.5 border border-black/70 [@media(max-height:380px)]:hidden"
          aria-hidden="true"
        />

        <p className="font-marker text-[13px] sm:text-[15px] text-white/95 mt-1.5 hud-shadow leading-snug [@media(max-height:380px)]:hidden">
          {tagline}
        </p>

        <div className="mt-3 [@media(max-height:380px)]:mt-2.5 flex flex-col gap-2 w-full max-w-[360px]">
          <button
            type="button"
            data-start="true"
            onClick={() => onStart(continueIndex)}
            className="poster-btn poster-btn-yellow w-full text-[24px] h-[52px] [@media(max-height:380px)]:h-12"
          >
            <Play className="w-6 h-6 fill-current" />
            <span>{continueIndex > 0 ? 'Continuar' : 'Jugar'}</span>
            <span className="font-marker normal-case text-[11px] tracking-normal absolute -top-2.5 -right-2 bg-[var(--ec-red)] text-white px-1.5 py-0.5 rounded-sm rotate-6 border-2 border-black">
              ¡de una!
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenEpisodes}
              className="poster-btn poster-btn-paper text-[17px] h-12 [@media(max-height:380px)]:h-11"
            >
              <Layers className="w-5 h-5" />
              <span>Capítulos</span>
            </button>
            <button
              type="button"
              onClick={onOpenShop}
              className="poster-btn poster-btn-blue text-[17px] h-12 [@media(max-height:380px)]:h-11"
              aria-label={`Bazar, tienes ${save.walletPlatica} de platica`}
            >
              <ShoppingBag className="w-5 h-5" />
              <span>Bazar · ${save.walletPlatica}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onStartEndless}
              className="poster-btn poster-btn-red text-[17px] h-12 [@media(max-height:380px)]:h-11"
            >
              <Flame className="w-5 h-5" />
              <span>Infinito{save.endlessBestWave > 1 ? ` · ${save.endlessBestWave}` : ''}</span>
            </button>
            <button
              type="button"
              onClick={onStartDaily}
              className="poster-btn poster-btn-paper text-[17px] h-12 [@media(max-height:380px)]:h-11"
            >
              <Calendar className="w-5 h-5" />
              <span>Reto diario</span>
            </button>
          </div>

          <div
            className="flex items-center gap-1 bg-black/80 border-2 border-white/85 rounded-[10px] p-1"
            role="radiogroup"
            aria-label="Dificultad"
          >
            {difficulties.map((d) => {
              const active = save.difficulty === d;
              return (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onSelectDifficulty(d)}
                  className={`flex-1 h-10 [@media(max-height:380px)]:h-9 rounded-md font-headline uppercase tracking-wide text-[15px] cursor-pointer transition-colors ${
                    active
                      ? 'bg-[var(--ec-yellow)] text-[var(--ink)]'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  {DIFFICULTY_CONFIGS[d].label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Cinta de datos curiosos, abajo a la derecha de la columna */}
      <div className="absolute bottom-0 right-0 left-[396px] flex items-stretch h-6 border-2 border-black bg-[var(--paper)] text-[var(--ink)] rounded-sm overflow-hidden pointer-events-none">
        <span className="shrink-0 flex items-center bg-[var(--ec-red)] text-white font-headline uppercase tracking-wider text-[12px] px-2 border-r-2 border-black">
          ¿Sabías que?
        </span>
        <div className="ticker flex-1 flex items-center" aria-hidden="true">
          <div className="ticker-track">
            {news.map((headline, i) => (
              <span key={i} className="text-[12px] font-semibold px-4">
                <span className="text-[var(--ec-blue)] mr-2">★</span>
                {headline}
              </span>
            ))}
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
