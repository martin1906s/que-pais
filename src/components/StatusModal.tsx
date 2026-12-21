import { useEffect, useState } from 'react';
import { ERAS } from '../game/eras';
import {
  HIMNO_NACIONAL_CLIP,
  historicalAudio,
  type AudioPlaybackState,
} from '../game/historicalAudio';
import { Music, Settings, SkipForward } from 'lucide-react';
import { computePoliticalVerdict } from '../game/rules';
import { DIFFICULTY_CONFIGS } from '../game/skinsAndShop';
import type { DifficultyId, GameOutcome, GamePhase, RunStats } from '../game/types';

interface StatusModalProps {
  phase: GamePhase;
  outcome: GameOutcome;
  stats: RunStats;
  eraIndex: number;
  bestScore: number;
  onResume: () => void;
  onRestart: () => void;
  onOpenEpisodes: () => void;
  onOpenShop: () => void;
  onOpenSummary: (eraId: string) => void;
  onReturnTitle: () => void;
  difficulty: DifficultyId;
  onOpenSettings: () => void;
}

export function StatusModal({
  phase,
  outcome,
  stats,
  eraIndex,
  bestScore,
  onResume,
  onRestart,
  onOpenEpisodes,
  onOpenShop,
  onOpenSummary,
  onReturnTitle,
  difficulty,
  onOpenSettings,
}: StatusModalProps) {
  const [audioState, setAudioState] = useState<AudioPlaybackState>(() =>
    historicalAudio.getState(),
  );

  useEffect(() => {
    return historicalAudio.subscribe(setAudioState);
  }, []);

  if (phase !== 'paused' && phase !== 'gameover') return null;

  const era = ERAS[eraIndex] || ERAS[0];
  const verdict = outcome === 'victory' ? computePoliticalVerdict(stats) : null;
  const reflectionNarrationLabel = 'Reflexión Histórica Final';
  const isReadingReflection =
    audioState.narrating && audioState.narrationLabel === reflectionNarrationLabel;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6 bg-slate-950/85 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={
        phase === 'paused'
          ? 'Juego en Pausa'
          : outcome === 'victory'
            ? 'Veredicto y Reflexión Histórica Final'
            : 'Fin de la Partida'
      }
      data-testid="status-modal"
    >
      <div
        className={`game-panel w-full p-6 sm:p-8 my-auto ${
          outcome === 'victory' ? 'max-w-2xl max-h-[90vh] overflow-y-auto' : 'max-w-lg'
        }`}
      >
        {phase === 'paused' && (
          <>
            <div className="text-xs font-mono-num font-bold text-amber-400">
              PAUSA · {era.yearLabel} · {era.locationLabel}
            </div>
            <h2 className="font-game text-3xl font-bold text-white mt-1">
              {era.title}
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              {era.subtitle} — Protagonista: {era.leaderName}
            </p>

            {/* Open horizontal metrics separated by hairlines (no sub-cards) */}
            <div className="grid grid-cols-3 gap-4 mt-5 py-4 border-y border-white/12 text-center">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Puntaje</div>
                <div className="font-mono-num text-xl font-bold text-white mt-0.5">
                  {Math.round(stats.score)}
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Integridad</div>
                <div className="font-mono-num text-xl font-bold text-emerald-400 mt-0.5">
                  {Math.round(stats.integridad)}%
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Pueblo</div>
                <div className="font-mono-num text-xl font-bold text-amber-400 mt-0.5">
                  {Math.round(stats.popularidad)}
                </div>
              </div>
            </div>

            {stats.activeConsequenceLabel && (
              <p className="mt-3 text-xs text-amber-300 font-medium border-l-2 border-amber-400 pl-2.5">
                Consecuencia vigente: {stats.activeConsequenceLabel}
              </p>
            )}

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onResume}
                className="game-btn game-btn-gold text-base px-6 py-2.5"
              >
                Reanudar Partida
              </button>

              {/* Selector rápido de música ecuatoriana */}
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/5 border border-white/10">
                <div className="flex items-center gap-2 min-w-0">
                  <Music className="w-4 h-4 text-amber-300 shrink-0" />
                  <span className="text-xs font-bold text-slate-200 truncate">
                    {audioState.currentTrackTitle}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => historicalAudio.toggleAnthem()}
                    className={`game-btn text-xs px-2.5 py-1 ${
                      audioState.anthemPlaying ? 'game-btn-crimson' : 'game-btn-blue'
                    }`}
                  >
                    {audioState.anthemPlaying ? '■ Detener' : '▶ Sonar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => historicalAudio.nextTrack()}
                    className="game-btn game-btn-dark text-xs px-2 py-1 flex items-center gap-1"
                    title="Siguiente canción ecuatoriana"
                    aria-label="Siguiente canción ecuatoriana"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="game-btn game-btn-blue text-sm px-3 py-2 flex items-center justify-center gap-1.5"
                >
                  <Settings className="w-4 h-4" />
                  Configuración
                </button>
                <button
                  type="button"
                  onClick={() => onOpenSummary(era.id)}
                  className="game-btn game-btn-dark text-sm px-3 py-2"
                >
                  Resumen Histórico
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onOpenEpisodes}
                  className="game-btn game-btn-dark text-sm px-3 py-2"
                >
                  Episodios ({ERAS.length})
                </button>
                <button
                  type="button"
                  onClick={onOpenShop}
                  className="game-btn game-btn-dark text-sm px-3 py-2"
                >
                  Tienda y Ropa
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onRestart}
                  className="game-btn game-btn-dark text-sm px-4 py-2"
                >
                  Reiniciar Capítulo
                </button>
                <button
                  type="button"
                  onClick={onReturnTitle}
                  className="game-btn game-btn-crimson text-sm px-4 py-2"
                >
                  Menú Principal
                </button>
              </div>
            </div>
          </>
        )}

        {phase === 'gameover' && outcome === 'victory' && verdict && (
          <div data-testid="victory-reflection-panel">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-mono-num font-bold text-emerald-400">
                HISTORIA COMPLETADA · ECUADOR 1830 — 2025
              </span>
              <span
                className="font-game text-xs font-bold px-2.5 py-0.5 rounded text-white"
                style={{ backgroundColor: verdict.badgeColor }}
              >
                VEREDICTO FINAL
              </span>
            </div>

            <h2 className="font-game text-3xl sm:text-4xl font-bold text-white mt-2 leading-tight">
              {verdict.rankTitle}
            </h2>
            <div className="text-sm font-bold text-amber-400 mt-1">
              {verdict.headline}
            </div>
            <p className="mt-3 text-sm text-slate-200 leading-relaxed">
              {verdict.summary}
            </p>

            {/* Open metrics row */}
            <div className="grid grid-cols-3 gap-4 mt-5 py-4 border-y border-white/12 text-center">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Puntaje / Récord</div>
                <div className="font-mono-num text-base sm:text-lg font-bold text-white mt-0.5">
                  {Math.round(stats.score)} / {Math.max(bestScore, Math.round(stats.score))}
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Integridad</div>
                <div className="font-mono-num text-base sm:text-lg font-bold text-emerald-400 mt-0.5">
                  {Math.round(stats.integridad)}%
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Decisiones</div>
                <div className="font-mono-num text-base sm:text-lg font-bold text-amber-400 mt-0.5">
                  {stats.honestChoices} Honestas / {stats.corruptChoices} Corruptas
                </div>
              </div>
            </div>

            {/* Dedicated Final Historical Reflection with Spanish Narration & Anthem */}
            <section className="mt-5 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-game text-xs font-bold uppercase tracking-widest text-amber-300">
                  Reflexión Histórica Final
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="victory-narrate-reflection-btn"
                    disabled={!audioState.speechSupported}
                    onClick={() =>
                      historicalAudio.toggleNarration(
                        `${verdict.rankTitle}. ${verdict.summary} Reflexión histórica final: ${verdict.reflection}`,
                        reflectionNarrationLabel,
                      )
                    }
                    className={`game-btn text-xs px-3 py-1 ${
                      isReadingReflection ? 'game-btn-crimson' : 'game-btn-gold'
                    }`}
                  >
                    {isReadingReflection ? '■ Detener Voz' : 'Escuchar Reflexión'}
                  </button>
                  <button
                    type="button"
                    onClick={() => historicalAudio.toggleAnthem()}
                    className={`game-btn text-xs px-3 py-1 ${
                      audioState.anthemPlaying ? 'game-btn-crimson' : 'game-btn-blue'
                    }`}
                  >
                    {audioState.anthemPlaying ? '■ Himno' : HIMNO_NACIONAL_CLIP.shortLabel}
                  </button>
                </div>
              </div>
              <p
                className="mt-2.5 text-sm sm:text-[15px] text-amber-100/95 leading-relaxed italic border-l-2 border-amber-400 pl-3.5"
                data-testid="victory-reflection-text"
              >
                “{verdict.reflection}”
              </p>
            </section>

            {/* Decision & Consequence Log (hairline list, no nested cards) */}
            {stats.decisionHistory.length > 0 && (
              <section className="mt-5 pt-4 border-t border-white/12">
                <h3 className="font-game text-xs font-bold uppercase tracking-widest text-sky-300 mb-2">
                  Decisiones y Consecuencias de tu Recorrido ({stats.decisionHistory.length})
                </h3>
                <div className="max-h-40 overflow-y-auto divide-y divide-white/10 pr-1 text-xs">
                  {stats.decisionHistory.map((item, idx) => (
                    <div key={`${item.eraId}-${idx}`} className="py-2 flex flex-col gap-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-white">
                          {item.yearLabel} · {item.eraTitle}
                        </span>
                        <span
                          className={`font-mono-num text-[11px] font-bold ${
                            item.choiceId === 'honest' ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          {item.choiceId === 'honest' ? 'HONESTA' : 'CORRUPTA'}
                        </span>
                      </div>
                      <div className="text-slate-300">
                        {item.consequenceTitle}: {item.consequenceEffect}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                data-start="true"
                onClick={() => {
                  historicalAudio.stopNarration();
                  onRestart();
                }}
                className="game-btn game-btn-gold text-base px-6 py-2.5 flex-1"
              >
                Jugar de Nuevo
              </button>
              <button
                type="button"
                onClick={() => {
                  historicalAudio.stopNarration();
                  onReturnTitle();
                }}
                className="game-btn game-btn-dark text-sm px-5 py-2.5"
              >
                Menú Principal
              </button>
            </div>
          </div>
        )}

        {phase === 'gameover' && outcome === 'defeat' && (
          <>
            <div className="text-xs font-mono-num font-bold text-red-400">
              DERROTA EN {era.yearLabel} · {era.locationLabel}
            </div>
            <h2 className="font-game text-3xl font-bold text-white mt-1 leading-tight">
              Te Quedaste Sin Aguante
            </h2>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">
              Los represores cerraron el paso en {era.title}. Repasa el resumen histórico o vuelve a la jornada con la fuerza del pueblo.
            </p>

            {/* Recordatorio: la dificultad se cambia en Ajustes y vale para el reintento */}
            <div className="mt-4 flex items-center gap-3 rounded-lg border-2 border-dashed border-white/20 bg-white/5 p-3">
              <p className="flex-1 text-[13px] text-slate-200 leading-snug">
                Estás en{' '}
                <span
                  className="font-bold px-1.5 py-0.5 rounded-sm text-white"
                  style={{ backgroundColor: DIFFICULTY_CONFIGS[difficulty].badgeColor }}
                >
                  {DIFFICULTY_CONFIGS[difficulty].label}
                </span>
                . Recuerda que puedes cambiar la dificultad en Ajustes antes de reintentar.
              </p>
              <button
                type="button"
                onClick={onOpenSettings}
                className="game-btn game-btn-dark shrink-0 inline-flex items-center gap-1.5 text-sm px-4 min-h-11"
              >
                <Settings className="w-4 h-4" aria-hidden="true" />
                Ajustes
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4 mt-5 py-4 border-y border-white/12 text-center">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Época</div>
                <div className="font-mono-num text-base font-bold text-white mt-0.5">
                  {era.yearLabel} ({eraIndex + 1}/{ERAS.length})
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Puntaje / Récord</div>
                <div className="font-mono-num text-base font-bold text-amber-400 mt-0.5">
                  {Math.round(stats.score)} / {Math.max(bestScore, Math.round(stats.score))}
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Denuncias</div>
                <div className="font-mono-num text-base font-bold text-sky-400 mt-0.5">
                  {stats.denunciasLanded}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-2.5">
              <button
                type="button"
                data-start="true"
                onClick={onRestart}
                className="game-btn game-btn-gold text-base px-5 py-2.5 flex-1"
              >
                Intentar de Nuevo
              </button>
              <button
                type="button"
                onClick={() => onOpenSummary(era.id)}
                className="game-btn game-btn-blue text-sm px-4 py-2.5"
              >
                Ver Resumen
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="game-btn game-btn-dark text-sm px-4 py-2.5"
              >
                Menú
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
