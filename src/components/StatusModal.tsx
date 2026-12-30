import { useEffect, useRef, useState } from 'react';
import { ERAS } from '../game/eras';
import {
  HIMNO_NACIONAL_CLIP,
  historicalAudio,
  type AudioPlaybackState,
} from '../game/historicalAudio';
import { Settings } from 'lucide-react';
import { computePoliticalVerdict } from '../game/rules';
import { DIFFICULTY_CONFIGS } from '../game/skinsAndShop';
import type { CameraMode, DifficultyId, GameOutcome, GamePhase, RunStats } from '../game/types';
import { PauseMenu } from './PauseMenu';
import { useOverlay } from './ui';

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
  muted: boolean;
  cameraMode: CameraMode;
  onOpenHelp: () => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onPhotoMode: () => void;
  isFreeRoam?: boolean;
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
  muted,
  cameraMode,
  onOpenHelp,
  onToggleMute,
  onToggleCamera,
  onPhotoMode,
  isFreeRoam,
}: StatusModalProps) {
  const [audioState, setAudioState] = useState<AudioPlaybackState>(() =>
    historicalAudio.getState(),
  );

  useEffect(() => {
    return historicalAudio.subscribe(setAudioState);
  }, []);

  // Fin de partida: «atrás» no lo cierra (hay que elegir), pero el foco queda dentro.
  const gameoverRef = useRef<HTMLDivElement>(null);
  useOverlay(phase === 'gameover', null, gameoverRef);

  if (phase !== 'paused' && phase !== 'gameover') return null;

  if (phase === 'paused') {
    return (
      <PauseMenu
        eraIndex={eraIndex}
        stats={stats}
        difficulty={difficulty}
        muted={muted}
        cameraMode={cameraMode}
        onResume={onResume}
        onRestart={onRestart}
        onOpenEpisodes={onOpenEpisodes}
        onOpenShop={onOpenShop}
        onOpenSummary={onOpenSummary}
        onReturnTitle={onReturnTitle}
        onOpenSettings={onOpenSettings}
        onOpenHelp={onOpenHelp}
        onToggleMute={onToggleMute}
        onToggleCamera={onToggleCamera}
        onPhotoMode={onPhotoMode}
        isFreeRoam={isFreeRoam}
      />
    );
  }

  const era = ERAS[eraIndex] || ERAS[0];
  const verdict = outcome === 'victory' ? computePoliticalVerdict(stats) : null;
  const reflectionNarrationLabel = 'Reflexión Histórica Final';
  const isReadingReflection =
    audioState.narrating && audioState.narrationLabel === reflectionNarrationLabel;

  return (
    <div
      ref={gameoverRef}
      className="modal-backdrop fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6 bg-black/85 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={outcome === 'victory' ? 'Veredicto y Reflexión Histórica Final' : 'Fin de la Partida'}
      data-testid="status-modal"
    >
      <div
        className={`modal-panel poster-panel w-full my-auto ${
          outcome === 'victory' ? 'max-w-2xl max-h-[90vh] overflow-y-auto' : 'max-w-lg overflow-hidden'
        }`}
      >
        <div className={`h-1.5 ${outcome === 'victory' ? 'tricolor' : 'bg-[var(--ec-red)]'}`} aria-hidden="true" />
        <div className="p-5 sm:p-7">
        {phase === 'gameover' && outcome === 'victory' && verdict && (
          <div data-testid="victory-reflection-panel">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-mono-num font-bold text-emerald-400">
                HISTORIA COMPLETADA · ECUADOR 1830 — 2025
              </span>
              <span
                className="font-headline uppercase tracking-wider text-[13px] px-2.5 py-0.5 rounded-sm text-white border-2 border-[var(--ink)] shadow-[2px_2px_0_var(--ink)] -rotate-1"
                style={{ backgroundColor: verdict.badgeColor }}
              >
                VEREDICTO FINAL
              </span>
            </div>

            <h2 className="font-headline uppercase poster-title text-4xl sm:text-5xl text-white mt-2 leading-[0.95]">
              {verdict.rankTitle}
            </h2>
            <div className="text-sm font-bold text-amber-400 mt-1">
              {verdict.headline}
            </div>
            <p className="mt-3 text-sm text-slate-200 leading-relaxed">
              {verdict.summary}
            </p>

            {/* Open metrics row */}
            <div className="grid grid-cols-3 gap-4 mt-5 py-4 border-y border-dashed border-white/25 text-center">
              <div>
                <div className="text-[12px] uppercase tracking-wider text-slate-400">Puntaje / Récord</div>
                <div className="font-mono-num text-base sm:text-lg font-bold text-white mt-0.5">
                  {Math.round(stats.score)} / {Math.max(bestScore, Math.round(stats.score))}
                </div>
              </div>
              <div>
                <div className="text-[12px] uppercase tracking-wider text-slate-400">Integridad</div>
                <div className="font-mono-num text-base sm:text-lg font-bold text-emerald-400 mt-0.5">
                  {Math.round(stats.integridad)}%
                </div>
              </div>
              <div>
                <div className="text-[12px] uppercase tracking-wider text-slate-400">Decisiones</div>
                <div className="font-mono-num text-base sm:text-lg font-bold text-amber-400 mt-0.5">
                  {stats.honestChoices} Honestas / {stats.corruptChoices} Corruptas
                </div>
              </div>
            </div>

            {/* Dedicated Final Historical Reflection with Spanish Narration & Anthem */}
            <section className="mt-5 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-headline text-[15px] uppercase tracking-widest text-amber-300">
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
                    className={`poster-btn h-10 px-3 text-[14px] ${
                      isReadingReflection ? 'poster-btn-red' : 'poster-btn-yellow'
                    }`}
                  >
                    {isReadingReflection ? '■ Detener Voz' : 'Escuchar Reflexión'}
                  </button>
                  <button
                    type="button"
                    onClick={() => historicalAudio.toggleAnthem()}
                    className={`poster-btn h-10 px-3 text-[14px] ${
                      audioState.anthemPlaying ? 'poster-btn-red' : 'poster-btn-blue'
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
              <section className="mt-5 pt-4 border-t border-dashed border-white/25">
                <h3 className="font-headline text-[15px] uppercase tracking-widest text-sky-300 mb-2">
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
                          className={`font-mono-num text-[12px] font-bold ${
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
                className="poster-btn poster-btn-yellow h-12 px-6 text-[20px] flex-1"
              >
                Jugar de Nuevo
              </button>
              <button
                type="button"
                onClick={() => {
                  historicalAudio.stopNarration();
                  onReturnTitle();
                }}
                className="poster-btn poster-btn-dark h-12 px-5 text-[17px]"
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
            <h2 className="font-headline uppercase poster-title text-4xl text-white mt-1 leading-[0.95]">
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
                className="poster-btn poster-btn-dark shrink-0 h-11 px-4 text-[16px]"
              >
                <Settings className="w-4 h-4" aria-hidden="true" />
                Ajustes
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4 mt-5 py-4 border-y border-dashed border-white/25 text-center">
              <div>
                <div className="text-[12px] uppercase tracking-wider text-slate-400">Época</div>
                <div className="font-mono-num text-base font-bold text-white mt-0.5">
                  {era.yearLabel} ({eraIndex + 1}/{ERAS.length})
                </div>
              </div>
              <div>
                <div className="text-[12px] uppercase tracking-wider text-slate-400">Puntaje / Récord</div>
                <div className="font-mono-num text-base font-bold text-amber-400 mt-0.5">
                  {Math.round(stats.score)} / {Math.max(bestScore, Math.round(stats.score))}
                </div>
              </div>
              <div>
                <div className="text-[12px] uppercase tracking-wider text-slate-400">Denuncias</div>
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
                className="poster-btn poster-btn-yellow h-12 px-5 text-[20px] flex-1"
              >
                Intentar de Nuevo
              </button>
              <button
                type="button"
                onClick={() => onOpenSummary(era.id)}
                className="poster-btn poster-btn-blue h-12 px-4 text-[17px]"
              >
                Ver Resumen
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="poster-btn poster-btn-dark h-12 px-4 text-[17px]"
              >
                Menú
              </button>
            </div>
          </>
        )}
        </div>
      </div>
    </div>
  );
}
