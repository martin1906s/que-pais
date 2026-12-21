import { BookMarked, Calendar, Flame, Gamepad2, Gift, HelpCircle, IdCard, Layers, Music, Play, Settings, ShieldCheck, ShoppingBag, SkipForward, Sliders, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ERAS } from '../game/eras';
import { historicalAudio, type AudioPlaybackState } from '../game/historicalAudio';
import { getDailyStreakStatus } from '../game/rules';
import { FUN_FACTS, pickTagline } from '../game/titleCopy';
import type { SaveProgress } from '../game/types';
import { Button, IconButton } from './ui';

interface TitleScreenProps {
  save: SaveProgress;
  onStart: (eraIndex: number) => void;
  onStartEndless: () => void;
  onStartDaily: () => void;
  onOpenEpisodes: () => void;
  onOpenShop: () => void;
  onOpenArcade: () => void;
  onOpenAlbum: () => void;
  onOpenPassport: () => void;
  onOpenStreak: () => void;
  onOpenAchievements: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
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
  onOpenArcade,
  onOpenAlbum,
  onOpenPassport,
  onOpenStreak,
  onOpenAchievements,
  onOpenSettings,
  onOpenHelp,
  onCycleGraphics,
  onOpenLegal,
}: TitleScreenProps) {
  const streakStatus = getDailyStreakStatus(save);
  const [audioState, setAudioState] = useState<AudioPlaybackState>(() =>
    historicalAudio.getState(),
  );
  const [tagline] = useState(pickTagline);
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
        <Button
          variant="dark"
          size="sm"
          icon={Sliders}
          iconClassName="text-[var(--ec-yellow)]"
          onClick={onCycleGraphics}
          aria-label="Calidad gráfica"
        >
          3D: {qualityLabel}
        </Button>
        <IconButton
          icon={Music}
          label={audioState.anthemPlaying ? `Detener: ${audioState.currentTrackTitle}` : `Reproducir: ${audioState.currentTrackTitle}`}
          active={audioState.anthemPlaying}
          onClick={() => historicalAudio.toggleAnthem()}
        />
        {audioState.anthemPlaying && (
          <Button
            variant="dark"
            size="sm"
            icon={SkipForward}
            iconClassName="text-[var(--ec-yellow)]"
            onClick={() => historicalAudio.nextTrack()}
            aria-label="Siguiente canción ecuatoriana"
          >
            <span className="max-w-[110px] truncate">{audioState.currentTrackTitle}</span>
          </Button>
        )}
        <IconButton
          icon={Gift}
          label={streakStatus.canClaim ? 'Cobrar La Yapa del Día' : 'Racha Diaria'}
          active={streakStatus.canClaim}
          iconClassName={streakStatus.canClaim ? 'text-slate-950 animate-bounce' : 'text-[var(--ec-yellow)]'}
          onClick={onOpenStreak}
        />
        <IconButton
          icon={IdCard}
          label="Pasaporte Ecuatoriano"
          iconClassName="text-sky-300"
          onClick={onOpenPassport}
        />
        <IconButton
          icon={BookMarked}
          label="Álbum de Estampas"
          iconClassName="text-[var(--ec-yellow)]"
          onClick={onOpenAlbum}
        />
        <IconButton
          icon={Trophy}
          label="Logros"
          iconClassName="text-[var(--ec-yellow)]"
          onClick={onOpenAchievements}
        />
        <IconButton
          icon={HelpCircle}
          label="Cómo jugar"
          iconClassName="text-[var(--ec-yellow)]"
          onClick={onOpenHelp}
        />
        <IconButton icon={Settings} label="Ajustes" onClick={onOpenSettings} />
        <IconButton icon={ShieldCheck} label="Aviso legal" onClick={onOpenLegal} />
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
          <Button
            variant="primary"
            size="lg"
            icon={Play}
            iconClassName="fill-current"
            badge="¡de una!"
            fullWidth
            data-start="true"
            onClick={() => onStart(continueIndex)}
          >
            {continueIndex > 0 ? 'Continuar' : 'Jugar'}
          </Button>

          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" icon={Layers} onClick={onOpenEpisodes}>
              Capítulos
            </Button>
            <Button
              variant="info"
              icon={ShoppingBag}
              onClick={onOpenShop}
              aria-label={`Bazar, tienes ${save.walletPlatica} de platica`}
            >
              Bazar · ${save.walletPlatica}
            </Button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <Button variant="primary" size="sm" icon={Gamepad2} onClick={onOpenArcade}>
              Arcade
            </Button>
            <Button variant="danger" size="sm" icon={Flame} onClick={onStartEndless}>
              Infinito{save.endlessBestWave > 1 ? ` · ${save.endlessBestWave}` : ''}
            </Button>
            <Button variant="secondary" size="sm" icon={Calendar} onClick={onStartDaily}>
              Diario
            </Button>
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
