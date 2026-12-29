import { ChevronUp, Pause, Play, SkipForward } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ECUADOR_TRACKS, historicalAudio, type AudioPlaybackState } from '../game/historicalAudio';
import type { HudSnapshot } from '../game/types';
import { SHELL_COLOR } from './CassettePlayer';
import { uiTick } from './ui';

interface NowPlayingCardProps {
  /** Radio del vehículo; `null` cuando el jugador va a pie. */
  radio: HudSnapshot['radio'];
  onNextRadio?: () => void;
}

/** Tiempo que la tarjeta queda abierta sin tocarla antes de volver a encogerse. */
const AUTO_CLOSE_MS = 6000;
/** Al cambiar de canción se asoma abierta este rato y luego se encoge sola. */
const PEEK_MS = 3500;

/**
 * "Sonando ahora" plegable: empieza como una pastilla pequeña (disco + canción) y al
 * tocarla se despliega con la emisora y el botón de pausa / cambiar emisora.
 * Cuando cambia la canción se asoma abierta un momento y se vuelve a encoger.
 */
export function NowPlayingCard({ radio, onNextRadio }: NowPlayingCardProps) {
  const [audio, setAudio] = useState<AudioPlaybackState>(() => historicalAudio.getState());
  useEffect(() => historicalAudio.subscribe(setAudio), []);
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<number | undefined>(undefined);

  const onRadio = !!radio && radio.stationId !== 'off';
  const track = ECUADOR_TRACKS.find((t) => t.id === audio.currentTrackId) ?? ECUADOR_TRACKS[0];
  // Éxitos (MP3) y Noticias traen su propio texto; las emisoras sintetizadas tocan
  // pistas del repertorio, así que su título sale del reproductor.
  const radioOwnsTitle = onRadio && (radio.stationId === 'exitos_fm' || radio.stationId === 'noticias_fm');
  const title = radioOwnsTitle ? radio.nowPlaying : track.shortLabel ?? track.title;
  const subtitle = onRadio ? `${radio.freq} · ${radio.stationName}` : track.genre;
  const accent = onRadio ? radio.color : SHELL_COLOR[track.id];
  const playing = onRadio || audio.anthemPlaying;
  const hidden = audio.muted && !onRadio;

  const scheduleClose = (ms: number) => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), ms);
  };
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  // Canción nueva: se asoma abierta y se vuelve a encoger.
  const firstTitle = useRef(true);
  useEffect(() => {
    if (firstTitle.current) {
      firstTitle.current = false;
      return;
    }
    setOpen(true);
    scheduleClose(PEEK_MS);
  }, [title]);

  if (hidden) return null;

  const toggle = () => {
    uiTick();
    const next = !open;
    setOpen(next);
    if (next) scheduleClose(AUTO_CLOSE_MS);
    else window.clearTimeout(closeTimer.current);
  };

  const action = () => {
    uiTick();
    if (onRadio) onNextRadio?.();
    else historicalAudio.toggleAnthem();
    scheduleClose(AUTO_CLOSE_MS);
  };

  return (
    <div
      className={`now-playing pointer-events-auto ${playing ? 'is-playing' : ''} ${open ? 'is-open' : ''}`}
      style={{ '--np-accent': accent } as CSSProperties}
    >
      <button
        type="button"
        className="now-playing-toggle"
        onClick={toggle}
        aria-expanded={open}
        aria-label={`${playing ? 'Sonando' : 'En pausa'}: ${title}. ${open ? 'Encoger' : 'Ver más'}`}
      >
        <span className="now-playing-disc" aria-hidden="true">
          <span className="now-playing-disc-label" />
        </span>

        {/* Pastilla encogida: ecualizador + título corto */}
        <span className="now-playing-fold is-mini" aria-hidden="true">
          <span className="now-playing-fold-inner">
            <span className="now-playing-mini">
              <span className="now-playing-eq">
                <i /><i /><i /><i />
              </span>
              <span className="now-playing-mini-title">{title}</span>
            </span>
          </span>
        </span>

        {/* Desplegada: emisora / género completos */}
        <span className="now-playing-fold is-full" aria-hidden="true">
          <span className="now-playing-fold-inner">
            <span className="now-playing-body">
              <span className="now-playing-kicker">
                <span className="now-playing-eq">
                  <i /><i /><i /><i />
                </span>
                {onRadio ? 'En la radio' : playing ? 'Sonando ahora' : 'En pausa'}
                <ChevronUp className="now-playing-chev" />
              </span>
              <span key={title} className="now-playing-title">{title}</span>
              <span className="now-playing-sub">{subtitle}</span>
            </span>
          </span>
        </span>
      </button>

      <span className="now-playing-fold is-full is-action">
        <span className="now-playing-fold-inner">
          <button
            type="button"
            onClick={action}
            tabIndex={open ? 0 : -1}
            aria-hidden={!open}
            className="now-playing-action"
            aria-label={onRadio ? 'Cambiar de emisora' : playing ? 'Pausar música' : 'Reanudar música'}
          >
            {onRadio ? (
              <SkipForward className="w-4 h-4" />
            ) : playing ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4" />
            )}
          </button>
        </span>
      </span>
    </div>
  );
}
