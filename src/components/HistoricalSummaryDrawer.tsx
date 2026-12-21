import { Music, Square, Volume2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ERAS } from '../game/eras';
import {
  HIMNO_NACIONAL_CLIP,
  historicalAudio,
  type AudioPlaybackState,
} from '../game/historicalAudio';
import { PORTRAIT_ASSETS } from '../game/portraits';
import { uiTick, useOverlay } from './ui';

interface HistoricalSummaryDrawerProps {
  eraId: string | null;
  onClose: () => void;
}

/** Nombre del periódico ficticio del juego (no imita a ningún diario real). */
const MASTHEAD = 'La Crónica de la República';

/**
 * Resumen histórico como portada de periódico de época: cabecera, titular a todo lo ancho,
 * columnas separadas por filetes, grabado del protagonista y sello del archivo.
 */
export function HistoricalSummaryDrawer({ eraId, onClose }: HistoricalSummaryDrawerProps) {
  const [audioState, setAudioState] = useState<AudioPlaybackState>(() => historicalAudio.getState());

  useEffect(() => historicalAudio.subscribe(setAudioState), []);

  const close = () => {
    historicalAudio.stopNarration();
    onClose();
  };

  const rootRef = useRef<HTMLDivElement>(null);
  useOverlay(Boolean(eraId), close, rootRef);

  useEffect(() => {
    if (!eraId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') {
        e.preventDefault();
        historicalAudio.stopNarration();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [eraId, onClose]);

  if (!eraId) return null;
  const era = ERAS.find((item) => item.id === eraId);
  if (!era) return null;

  const summary = era.detailedSummary;
  const portrait = PORTRAIT_ASSETS[era.leaderPortrait];
  const issue = String(era.index + 1).padStart(2, '0');
  const narrationLabel = `Resumen · ${era.yearLabel} ${era.title}`;
  const fullNarrationText = [
    `${era.yearLabel}. ${era.title}. ${era.locationLabel}.`,
    `Contexto histórico: ${summary.overview}`,
    `Causas principales: ${summary.causes}`,
    `Impacto en el Ecuador: ${summary.historicalImpact}`,
    `Reflexión: ${summary.reflection}`,
  ].join(' ');
  const isReadingThis = audioState.narrating && audioState.narrationLabel === narrationLabel;

  return (
    <div
      ref={rootRef}
      className="news-backdrop fixed inset-0 z-50 flex items-stretch justify-center gap-2 p-2 sm:p-3 bg-black/80 safe-hud"
      role="dialog"
      aria-modal="true"
      aria-label={`Resumen histórico de ${era.title}`}
      data-testid="historical-summary-drawer"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <article lang="es" className="newspaper relative flex-1 min-w-0 max-w-[980px] h-full flex flex-col">
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-6 pb-5">
          {/* Cabecera del diario */}
          <header className="news-masthead">
            <div className="news-meta">
              <span>Edición N.º {issue}</span>
              <span className="hidden sm:inline">{era.locationLabel}</span>
              <span>Año {era.yearLabel}</span>
            </div>
            <p className="news-title">{MASTHEAD}</p>
            <div className="news-meta news-meta-bottom">
              <span>Archivo educativo del Ecuador</span>
              <span className="news-tricolor" aria-hidden="true" />
              <span>Precio: un real</span>
            </div>
          </header>

          {/* Titular */}
          <h2 className="news-headline">{era.title}</h2>
          <p className="news-deck">{era.subtitle}</p>

          {/* Cuerpo en tres columnas */}
          <div className="news-columns">
            <section>
              <h3 className="news-kicker">Contexto histórico</h3>
              <p className="news-text news-dropcap">{summary.overview}</p>
              <h3 className="news-kicker mt-3">Causas principales</h3>
              <p className="news-text">{summary.causes}</p>
            </section>

            <section>
              <figure className="news-engraving">
                <img src={portrait.src} alt={`Grabado de ${era.leaderName}`} loading="lazy" />
                <figcaption>{era.leaderName} · {era.locationLabel}</figcaption>
              </figure>
              <h3 className="news-kicker mt-3">Protagonistas</h3>
              <ul className="news-figures">
                {summary.keyFigures.map((figure) => (
                  <li key={figure}>{figure}</li>
                ))}
              </ul>
            </section>

            <section>
              <h3 className="news-kicker">Impacto en el Ecuador</h3>
              <p className="news-text">{summary.historicalImpact}</p>
              <blockquote className="news-quote">
                <span className="news-quote-label">Reflexión</span>
                {summary.reflection}
              </blockquote>
              <div className="news-seal" aria-hidden="true">
                <span>Archivo</span>
                <strong>{era.yearLabel}</strong>
                <span>Ecuador</span>
              </div>
            </section>
          </div>
        </div>
      </article>

      {/* Botonera a un costado del papel, para no tapar el texto */}
      <div className="news-tools">
          <button
            type="button"
            data-testid="summary-narrate-btn"
            disabled={!audioState.speechSupported}
            onClick={() => {
              uiTick();
              historicalAudio.toggleNarration(fullNarrationText, narrationLabel);
            }}
            className={`news-tool ${isReadingThis ? 'is-on' : ''}`}
            aria-pressed={isReadingThis}
            aria-label={isReadingThis ? 'Detener narración' : 'Escuchar narración'}
          >
            {isReadingThis ? (
              <>
                <Square className="w-5 h-5 fill-current" aria-hidden="true" />
                <span className="news-tool-label">Detener</span>
              </>
            ) : (
              <>
                <Volume2 className="w-5 h-5" aria-hidden="true" />
                <span className="news-tool-label">Oír</span>
              </>
            )}
          </button>
          <button
            type="button"
            data-testid="summary-anthem-btn"
            onClick={() => {
              uiTick();
              historicalAudio.toggleAnthem();
            }}
            className={`news-tool ${audioState.anthemPlaying ? 'is-on' : ''}`}
            aria-pressed={audioState.anthemPlaying}
            aria-label={audioState.anthemPlaying ? 'Detener himno' : HIMNO_NACIONAL_CLIP.shortLabel}
          >
            <Music className="w-5 h-5" aria-hidden="true" />
            <span className="news-tool-label">{audioState.anthemPlaying ? 'Parar' : audioState.anthemLoading ? '…' : 'Himno'}</span>
          </button>
          <button
            type="button"
            data-testid="summary-close-btn"
            onClick={close}
            className="news-tool news-close"
            aria-label="Cerrar periódico"
            autoFocus
          >
            <X className="w-5 h-5 stroke-[3]" aria-hidden="true" />
          </button>
      </div>
    </div>
  );
}
