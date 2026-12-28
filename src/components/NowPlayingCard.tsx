import { Pause, Play, SkipForward } from 'lucide-react';
import { useEffect, useState, type CSSProperties } from 'react';
import { ECUADOR_TRACKS, historicalAudio, type AudioPlaybackState } from '../game/historicalAudio';
import type { HudSnapshot } from '../game/types';
import { SHELL_COLOR } from './CassettePlayer';
import { uiTick } from './ui';

interface NowPlayingCardProps {
  /** Radio del vehículo; `null` cuando el jugador va a pie. */
  radio: HudSnapshot['radio'];
  onNextRadio?: () => void;
}

/**
 * Tarjeta "sonando ahora": un disco que gira, ecualizador y la canción actual.
 * En vehículo muestra la emisora y cambia de estación; a pie, pausa o reanuda la música.
 */
export function NowPlayingCard({ radio, onNextRadio }: NowPlayingCardProps) {
  const [audio, setAudio] = useState<AudioPlaybackState>(() => historicalAudio.getState());
  useEffect(() => historicalAudio.subscribe(setAudio), []);

  const onRadio = !!radio && radio.stationId !== 'off';
  if (audio.muted && !onRadio) return null;

  const track = ECUADOR_TRACKS.find((t) => t.id === audio.currentTrackId) ?? ECUADOR_TRACKS[0];
  // Éxitos (MP3) y Noticias traen su propio texto; las emisoras sintetizadas tocan
  // pistas del repertorio, así que su título sale del reproductor.
  const radioOwnsTitle = onRadio && (radio.stationId === 'exitos_fm' || radio.stationId === 'noticias_fm');
  const title = radioOwnsTitle ? radio.nowPlaying : track.shortLabel ?? track.title;
  const subtitle = onRadio ? `${radio.freq} · ${radio.stationName}` : track.genre;
  const accent = onRadio ? radio.color : SHELL_COLOR[track.id];
  const playing = onRadio || audio.anthemPlaying;

  const action = () => {
    uiTick();
    if (onRadio) onNextRadio?.();
    else historicalAudio.toggleAnthem();
  };

  return (
    <button
      type="button"
      onClick={action}
      className={`now-playing pointer-events-auto ${playing ? 'is-playing' : ''}`}
      style={{ '--np-accent': accent } as CSSProperties}
      aria-label={
        onRadio
          ? `Sonando ${title} en ${radio.stationName}. Toca para cambiar de emisora`
          : `${playing ? 'Sonando' : 'En pausa'}: ${title}. Toca para ${playing ? 'pausar' : 'reanudar'}`
      }
    >
      <span className="now-playing-disc" aria-hidden="true">
        <span className="now-playing-disc-label" />
      </span>
      <span className="now-playing-body">
        <span className="now-playing-kicker" aria-hidden="true">
          <span className="now-playing-eq">
            <i /><i /><i /><i />
          </span>
          {onRadio ? 'En la radio' : playing ? 'Sonando ahora' : 'En pausa'}
        </span>
        <span key={title} className="now-playing-title">{title}</span>
        <span className="now-playing-sub">{subtitle}</span>
      </span>
      <span className="now-playing-action" aria-hidden="true">
        {onRadio ? (
          <SkipForward className="w-4 h-4" />
        ) : playing ? (
          <Pause className="w-4 h-4" />
        ) : (
          <Play className="w-4 h-4" />
        )}
      </span>
    </button>
  );
}
