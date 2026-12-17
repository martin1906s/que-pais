import { useEffect, useState } from 'react';
import { ERAS } from '../game/eras';
import {
  HIMNO_NACIONAL_CLIP,
  historicalAudio,
  type AudioPlaybackState,
} from '../game/historicalAudio';

interface HistoricalSummaryDrawerProps {
  eraId: string | null;
  onClose: () => void;
}

export function HistoricalSummaryDrawer({
  eraId,
  onClose,
}: HistoricalSummaryDrawerProps) {
  const [audioState, setAudioState] = useState<AudioPlaybackState>(() =>
    historicalAudio.getState(),
  );

  useEffect(() => {
    return historicalAudio.subscribe(setAudioState);
  }, []);

  useEffect(() => {
    if (!eraId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyH') {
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
  const narrationLabel = `Resumen · ${era.yearLabel} ${era.title}`;
  const fullNarrationText = [
    `${era.yearLabel}. ${era.title}. ${era.locationLabel}.`,
    `Contexto histórico: ${summary.overview}`,
    `Causas principales: ${summary.causes}`,
    `Impacto en el Ecuador: ${summary.historicalImpact}`,
    `Reflexión: ${summary.reflection}`,
  ].join(' ');

  const isReadingThis =
    audioState.narrating && audioState.narrationLabel === narrationLabel;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/75"
      role="dialog"
      aria-modal="true"
      aria-label={`Resumen histórico de ${era.title}`}
      data-testid="historical-summary-drawer"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          historicalAudio.stopNarration();
          onClose();
        }
      }}
    >
      <aside className="relative w-full max-w-2xl h-full bg-[#0c1220] text-slate-100 border-l border-white/15 shadow-2xl flex flex-col overflow-hidden">
        {/* Top Editorial Header */}
        <header className="px-6 sm:px-8 pt-6 pb-4 border-b border-white/12 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num font-bold text-amber-400">
              <span>EPISODIO {String(era.index + 1).padStart(2, '0')}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>{era.yearLabel}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-sky-300 font-sans font-semibold">{era.locationLabel}</span>
            </div>
            <h2 className="font-game text-2xl sm:text-3xl font-bold text-white mt-1 leading-tight">
              {era.title}
            </h2>
            <p className="text-sm text-slate-300 mt-0.5">{era.subtitle}</p>
          </div>

          <button
            type="button"
            data-testid="summary-close-btn"
            onClick={() => {
              historicalAudio.stopNarration();
              onClose();
            }}
            className="game-btn game-btn-dark text-xs px-3 py-1.5 shrink-0"
          >
            Cerrar [Esc]
          </button>
        </header>

        {/* Audio Narration & National Anthem Strip (clean hairline, no nested cards) */}
        <div className="px-6 sm:px-8 py-3 border-b border-white/10 bg-slate-950/50 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="summary-narrate-btn"
              disabled={!audioState.speechSupported}
              onClick={() =>
                historicalAudio.toggleNarration(fullNarrationText, narrationLabel)
              }
              className={`game-btn text-xs px-3.5 py-1.5 ${
                isReadingThis ? 'game-btn-crimson' : 'game-btn-gold'
              }`}
            >
              {isReadingThis ? (
                <>
                  <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
                    <span className="w-0.5 h-full bg-white eq-bar" />
                    <span className="w-0.5 h-full bg-white eq-bar" style={{ animationDelay: '0.18s' }} />
                    <span className="w-0.5 h-full bg-white eq-bar" style={{ animationDelay: '0.35s' }} />
                  </span>
                  <span>Detener Narración</span>
                </>
              ) : (
                <span>Escuchar Narración (Voz)</span>
              )}
            </button>

            <button
              type="button"
              data-testid="summary-anthem-btn"
              onClick={() => historicalAudio.toggleAnthem()}
              className={`game-btn text-xs px-3 py-1.5 ${
                audioState.anthemPlaying ? 'game-btn-crimson' : 'game-btn-blue'
              }`}
            >
              {audioState.anthemPlaying
                ? 'Detener Himno'
                : audioState.anthemLoading
                  ? 'Cargando Himno...'
                  : HIMNO_NACIONAL_CLIP.shortLabel}
            </button>
          </div>

          <span className="text-[11px] font-mono-num text-slate-400">
            Archivo Educativo del Ecuador
          </span>
        </div>

        {/* Open Typographic Body (no boxed cards inside — clean vertical flow with hairline dividers) */}
        <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-6 space-y-6">
          <section>
            <h3 className="font-game text-xs font-bold uppercase tracking-widest text-amber-400">
              Contexto Histórico
            </h3>
            <p className="mt-2 text-sm sm:text-[15px] text-slate-200 leading-relaxed">
              {summary.overview}
            </p>
          </section>

          <section className="pt-5 border-t border-white/10">
            <h3 className="font-game text-xs font-bold uppercase tracking-widest text-sky-400">
              Causas Principales
            </h3>
            <p className="mt-2 text-sm sm:text-[15px] text-slate-200 leading-relaxed">
              {summary.causes}
            </p>
          </section>

          <section className="pt-5 border-t border-white/10">
            <h3 className="font-game text-xs font-bold uppercase tracking-widest text-emerald-400">
              Protagonistas Reales
            </h3>
            <ul className="mt-2.5 space-y-1.5 text-sm text-slate-200">
              {summary.keyFigures.map((figure) => (
                <li key={figure} className="flex items-start gap-2.5">
                  <span className="text-amber-400 mt-0.5 shrink-0" aria-hidden="true">▸</span>
                  <span>{figure}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="pt-5 border-t border-white/10">
            <h3 className="font-game text-xs font-bold uppercase tracking-widest text-rose-400">
              Impacto en el Ecuador
            </h3>
            <p className="mt-2 text-sm sm:text-[15px] text-slate-200 leading-relaxed">
              {summary.historicalImpact}
            </p>
          </section>

          <section className="pt-5 border-t border-amber-400/30">
            <h3 className="font-game text-xs font-bold uppercase tracking-widest text-amber-300">
              Reflexión Histórica
            </h3>
            <p className="mt-2 text-sm sm:text-[15px] font-medium text-amber-100/95 leading-relaxed italic">
              “{summary.reflection}”
            </p>
          </section>
        </div>
      </aside>
    </div>
  );
}
