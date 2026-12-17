import { useEffect, useRef, useState } from 'react';
import {
  HIMNO_NACIONAL_CLIP,
  historicalAudio,
  type AudioPlaybackState,
} from '../game/historicalAudio';
import { PORTRAIT_ASSETS } from '../game/portraits';
import type { ActiveDialogue, OnomatopoeiaSfx, PoliticalChoice } from '../game/types';

interface ComicDialogueModalProps {
  dialogue: ActiveDialogue;
  onDismiss: () => void;
  onSelectChoice: (choice: PoliticalChoice) => void;
  onPlaySfx: (sfx: OnomatopoeiaSfx) => void;
  onOpenSummary: (eraId: string) => void;
}

function OnomatopoeiaBurst({
  label,
  accentHex = '#D62828',
  onReplay,
}: {
  label: string;
  accentHex?: string;
  onReplay?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.currentTarget.blur();
        onReplay?.();
      }}
      title="Repetir efecto de sonido"
      className="relative inline-flex items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95 -rotate-3 select-none pointer-events-auto"
      data-testid="comic-onomatopoeia"
    >
      <svg
        viewBox="0 0 220 92"
        className="w-36 sm:w-44 h-auto drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
        aria-hidden="true"
      >
        <polygon
          points="14,46 34,26 26,8 62,20 90,4 114,20 148,6 160,24 198,14 188,38 214,50 186,62 196,84 156,74 134,88 106,74 72,88 58,70 18,80 32,58"
          fill={accentHex === '#F4C430' ? '#F4C430' : '#FDE047'}
          stroke="#0f172a"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className="absolute inset-0 flex items-center justify-center px-3 font-comic text-lg sm:text-xl tracking-wide text-center leading-none"
        style={{
          color: accentHex === '#F4C430' ? '#0f172a' : accentHex,
          textShadow: '1.5px 1.5px 0 #0f172a, -1px -1px 0 #ffffff',
        }}
      >
        {label}
      </span>
    </button>
  );
}

/**
 * Side-anchored dialogue overlay with Spanish voice narration,
 * Detailed Historical Summary trigger, and explicit real-consequence choices.
 */
export function ComicDialogueModal({
  dialogue,
  onDismiss,
  onSelectChoice,
  onPlaySfx,
  onOpenSummary,
}: ComicDialogueModalProps) {
  const [beatIndex, setBeatIndex] = useState(0);
  const [audioState, setAudioState] = useState<AudioPlaybackState>(() =>
    historicalAudio.getState(),
  );
  const openedAtRef = useRef(performance.now());
  const beats = dialogue.beats;
  const safeIndex = Math.min(beatIndex, Math.max(0, beats.length - 1));
  const currentBeat = beats[safeIndex];
  const isLastBeat = safeIndex >= beats.length - 1;

  useEffect(() => {
    return historicalAudio.subscribe(setAudioState);
  }, []);

  useEffect(() => {
    setBeatIndex(0);
    openedAtRef.current = performance.now();
    historicalAudio.stopNarration();
  }, [dialogue]);

  useEffect(() => {
    if (currentBeat?.sfxType) {
      onPlaySfx(currentBeat.sfxType);
    }
  }, [dialogue, safeIndex, currentBeat?.sfxType, onPlaySfx]);

  const handleAdvance = () => {
    historicalAudio.stopNarration();
    if (!isLastBeat) {
      setBeatIndex((idx) => Math.min(beats.length - 1, idx + 1));
    } else if (dialogue.kind !== 'era_decision') {
      onDismiss();
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') {
        if (performance.now() - openedAtRef.current < 220) return;
        e.preventDefault();
        historicalAudio.stopNarration();
        if (!isLastBeat) {
          setBeatIndex((idx) => Math.min(beats.length - 1, idx + 1));
        } else if (dialogue.kind !== 'era_decision') {
          onDismiss();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [beats.length, dialogue.kind, isLastBeat, onDismiss]);

  if (!currentBeat) return null;

  const isLeft = currentBeat.side === 'left';
  const activePortrait = PORTRAIT_ASSETS[currentBeat.portraitId];
  const otherBeat = beats.find((b) => b.side !== currentBeat.side);
  const otherPortrait = otherBeat ? PORTRAIT_ASSETS[otherBeat.portraitId] : null;

  const beatNarrationLabel = `${currentBeat.speaker} (${safeIndex + 1})`;
  const beatNarrationText = `${currentBeat.speaker}, ${currentBeat.role}: ${currentBeat.quote}${
    dialogue.chapterReflection && isLastBeat
      ? `. Reflexión del capítulo: ${dialogue.chapterReflection}`
      : ''
  }`;
  const isReadingBeat =
    audioState.narrating && audioState.narrationLabel === beatNarrationLabel;

  return (
    <div
      className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between p-4 sm:p-6"
      role="dialog"
      aria-modal="false"
      aria-label={dialogue.title}
      data-testid="comic-dialogue-modal"
    >
      {/* Subtle top & bottom scrims instead of boxy floating bars */}
      <div
        className="fixed inset-x-0 top-0 h-28 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(8,12,22,0.8) 0%, rgba(8,12,22,0.28) 60%, rgba(8,12,22,0) 100%)',
        }}
      />
      <div
        className="fixed inset-x-0 bottom-0 h-60 pointer-events-none"
        style={{
          background:
            'linear-gradient(0deg, rgba(8,12,22,0.86) 0%, rgba(8,12,22,0.34) 55%, rgba(8,12,22,0) 100%)',
        }}
      />

      {/* Top Open Header Bar: Episode Metadata + Voice Narration + Detailed Summary + Anthem */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm font-semibold hud-shadow">
          <span className="font-mono-num text-amber-400 font-bold">{dialogue.yearTag}</span>
          <span aria-hidden="true" className="text-slate-400">·</span>
          <span className="font-game text-white font-bold">{dialogue.title}</span>
          <span aria-hidden="true" className="text-slate-400 hidden sm:inline">·</span>
          <span className="text-slate-200 hidden sm:inline">{dialogue.locationLabel}</span>
          {beats.length > 1 && (
            <span className="font-mono-num text-amber-300 font-bold ml-1">
              {safeIndex + 1}/{beats.length}
            </span>
          )}
          {dialogue.stamp && (
            <span className="font-game text-xs font-bold px-2 py-0.5 rounded bg-red-600 text-white uppercase">
              {dialogue.stamp}
            </span>
          )}
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2" data-testid="dialogue-audio-bar">
          <button
            type="button"
            data-testid="dialogue-narrate-btn"
            disabled={!audioState.speechSupported}
            onClick={(e) => {
              e.currentTarget.blur();
              historicalAudio.toggleNarration(beatNarrationText, beatNarrationLabel);
            }}
            className={`game-btn text-xs px-3 py-1.5 whitespace-nowrap ${
              isReadingBeat ? 'game-btn-crimson' : 'game-btn-gold'
            }`}
          >
            {isReadingBeat ? '■ Detener Voz' : 'Escuchar Voz'}
          </button>

          <button
            type="button"
            data-testid="dialogue-summary-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSummary(dialogue.eraId);
            }}
            className="game-btn game-btn-blue text-xs px-3 py-1.5 whitespace-nowrap"
          >
            Resumen Histórico
          </button>

          <button
            type="button"
            data-testid="dialogue-anthem-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              historicalAudio.toggleAnthem();
            }}
            className={`game-btn text-xs px-3 py-1.5 whitespace-nowrap ${
              audioState.anthemPlaying ? 'game-btn-crimson' : 'game-btn-dark'
            }`}
          >
            {audioState.anthemPlaying ? '■ Himno' : `♪ ${HIMNO_NACIONAL_CLIP.shortLabel}`}
          </button>
        </div>
      </div>

      {/* Bottom Lateral Stage: Portraits & Speech Callouts emerging from LEFT & RIGHT edges */}
      <div className="relative z-10 mt-auto w-full flex items-end justify-between gap-4">
        {/* LEFT SIDE EDGE */}
        <div className="flex items-end gap-3.5 max-w-[94vw] md:max-w-[66vw]">
          {isLeft ? (
            <>
              <div className="shrink-0 flex flex-col items-center pointer-events-auto">
                <div
                  className="w-24 h-24 sm:w-32 sm:h-32 md:w-36 md:h-36 rounded-xl border-2 border-amber-400 shadow-[0_10px_24px_rgba(0,0,0,0.5)] overflow-hidden"
                  style={{ backgroundColor: activePortrait.frameBg }}
                >
                  <img
                    src={activePortrait.src}
                    alt={currentBeat.speaker}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top block"
                    data-testid="dialogue-portrait-left"
                  />
                </div>
                <span
                  className="mt-1.5 font-game text-xs sm:text-sm font-bold px-3 py-0.5 rounded shadow-md whitespace-nowrap"
                  style={{
                    backgroundColor: currentBeat.accentHex || '#1D4ED8',
                    color: currentBeat.accentHex === '#F4C430' ? '#0f172a' : '#f8fafc',
                  }}
                >
                  {currentBeat.speaker}
                </span>
              </div>

              <div className="relative flex flex-col gap-2 pointer-events-auto max-w-xl">
                {currentBeat.sfxLabel && (
                  <div className="self-end -mb-5 z-10">
                    <OnomatopoeiaBurst
                      label={currentBeat.sfxLabel}
                      accentHex={currentBeat.accentHex}
                      onReplay={() => currentBeat.sfxType && onPlaySfx(currentBeat.sfxType)}
                    />
                  </div>
                )}

                <div className="relative comic-bubble p-4">
                  <svg
                    viewBox="0 0 24 26"
                    className="absolute -left-[20px] bottom-6 w-5 h-5"
                    aria-hidden="true"
                  >
                    <polygon
                      points="24,2 2,14 24,24"
                      fill="#fdf6e3"
                      stroke="#14161f"
                      strokeWidth="3"
                      strokeLinejoin="round"
                    />
                    <line x1="23" y1="4" x2="23" y2="22" stroke="#fdf6e3" strokeWidth="4" />
                  </svg>

                  <div className="text-[11px] font-extrabold text-[#1d4ed8] uppercase tracking-wide mb-1">
                    {currentBeat.role}
                  </div>
                  <p
                    className="text-sm sm:text-base font-bold text-[#14161f] leading-snug"
                    data-testid="dialogue-bubble-text"
                  >
                    “{currentBeat.quote}”
                  </p>

                  {dialogue.missionGoal && isLastBeat && dialogue.kind !== 'era_decision' && (
                    <div className="mt-2.5 pt-2 border-t border-[#14161f]/15 text-xs font-extrabold text-[#1d4ed8]">
                      Misión: {dialogue.missionGoal}
                    </div>
                  )}

                  {dialogue.kind === 'era_result' && isLastBeat && (
                    <div className="mt-2.5 pt-2.5 border-t border-[#14161f]/20 space-y-1.5 text-xs">
                      {dialogue.consequenceTitle && (
                        <div className="font-extrabold text-[#991b1b]" data-testid="dialogue-consequence-applied">
                          Consecuencia: {dialogue.consequenceTitle} —{' '}
                          <span className="font-semibold text-[#14161f]">
                            {dialogue.consequenceEffect}
                          </span>
                        </div>
                      )}
                      {dialogue.chapterReflection && (
                        <p className="italic font-semibold text-[#1e3a8a]" data-testid="dialogue-chapter-reflection">
                          Reflexión: {dialogue.chapterReflection}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {dialogue.kind !== 'era_decision' && (
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      data-testid="dialogue-next-btn"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        handleAdvance();
                      }}
                      className="game-btn game-btn-gold text-sm sm:text-base px-5 py-2 whitespace-nowrap"
                    >
                      <span>
                        {!isLastBeat
                          ? 'Siguiente'
                          : dialogue.kind === 'era_intro'
                            ? 'Iniciar Misión'
                            : dialogue.kind === 'era_result'
                              ? 'Siguiente Capítulo'
                              : 'Continuar'}
                      </span>
                      <span aria-hidden="true">→</span>
                    </button>
                    <span className="text-[11px] font-medium text-slate-200 hud-shadow">
                      Espacio / Enter
                    </span>
                  </div>
                )}
              </div>
            </>
          ) : (
            otherBeat &&
            otherPortrait && (
              <div className="hidden md:flex flex-col items-center opacity-75 scale-90 origin-bottom-left">
                <div
                  className="w-24 h-24 rounded-xl border-2 border-white/25 shadow-lg overflow-hidden"
                  style={{ backgroundColor: otherPortrait.frameBg }}
                >
                  <img
                    src={otherPortrait.src}
                    alt={otherBeat.speaker}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top block"
                    data-testid="dialogue-portrait-left"
                  />
                </div>
                <span className="mt-1 text-[11px] font-bold text-slate-100 hud-shadow">
                  {otherBeat.speaker}
                </span>
              </div>
            )
          )}
        </div>

        {/* RIGHT SIDE EDGE */}
        <div className="flex items-end justify-end gap-3.5 max-w-[94vw] md:max-w-[66vw] ml-auto">
          {dialogue.kind === 'era_decision' && dialogue.choices && isLastBeat ? (
            <div className="pointer-events-auto flex flex-col gap-3 w-full sm:w-[440px]">
              <div className="text-xs font-game font-bold uppercase tracking-widest text-amber-300 hud-shadow">
                Elige tu postura — toda decisión tiene consecuencias reales
              </div>
              {dialogue.choices.map((choice) => {
                const isHonest = choice.id === 'honest';
                return (
                  <button
                    key={choice.id}
                    type="button"
                    data-testid={`choice-${choice.id}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      historicalAudio.stopNarration();
                      onSelectChoice(choice);
                    }}
                    className={`game-btn p-4 text-left flex-col items-start gap-1.5 ${
                      isHonest ? 'game-btn-emerald' : 'game-btn-crimson'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between gap-2">
                      <span className="font-game text-sm font-bold uppercase tracking-wide">
                        {isHonest ? 'Decisión Honesta · Del Lado del Pueblo' : 'Decisión Corrupta · Pacto de Poder'}
                      </span>
                      <span className="font-mono-num text-[11px] font-bold opacity-90">
                        {choice.sfxLabel}
                      </span>
                    </div>
                    <span className="font-sans text-xs sm:text-sm font-bold leading-snug">
                      {choice.label}
                    </span>
                    <span className="text-[11px] font-mono-num opacity-90">
                      {choice.subtitle}
                    </span>
                    <div className="w-full pt-1.5 mt-0.5 border-t border-black/20 text-[11px] font-sans leading-snug">
                      <strong>Consecuencia ({choice.consequenceTitle}):</strong>{' '}
                      {choice.consequenceEffect}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : !isLeft ? (
            <>
              <div className="relative flex flex-col items-end gap-2 pointer-events-auto max-w-xl">
                {currentBeat.sfxLabel && (
                  <div className="self-start -mb-5 z-10">
                    <OnomatopoeiaBurst
                      label={currentBeat.sfxLabel}
                      accentHex={currentBeat.accentHex}
                      onReplay={() => currentBeat.sfxType && onPlaySfx(currentBeat.sfxType)}
                    />
                  </div>
                )}

                <div className="relative comic-bubble p-4">
                  <svg
                    viewBox="0 0 24 26"
                    className="absolute -right-[20px] bottom-6 w-5 h-5"
                    aria-hidden="true"
                  >
                    <polygon
                      points="0,2 22,14 0,24"
                      fill="#fdf6e3"
                      stroke="#14161f"
                      strokeWidth="3"
                      strokeLinejoin="round"
                    />
                    <line x1="1" y1="4" x2="1" y2="22" stroke="#fdf6e3" strokeWidth="4" />
                  </svg>

                  <div className="text-[11px] font-extrabold text-[#d62828] uppercase tracking-wide mb-1">
                    {currentBeat.role}
                  </div>
                  <p
                    className="text-sm sm:text-base font-bold text-[#14161f] leading-snug"
                    data-testid="dialogue-bubble-text"
                  >
                    “{currentBeat.quote}”
                  </p>
                  {dialogue.missionGoal && isLastBeat && (
                    <div className="mt-2.5 pt-2 border-t border-[#14161f]/15 text-xs font-extrabold text-[#1d4ed8]">
                      Misión: {dialogue.missionGoal}
                    </div>
                  )}
                  {dialogue.kind === 'era_result' && isLastBeat && (
                    <div className="mt-2.5 pt-2.5 border-t border-[#14161f]/20 space-y-1.5 text-xs">
                      {dialogue.consequenceTitle && (
                        <div className="font-extrabold text-[#991b1b]" data-testid="dialogue-consequence-applied">
                          Consecuencia: {dialogue.consequenceTitle} —{' '}
                          <span className="font-semibold text-[#14161f]">
                            {dialogue.consequenceEffect}
                          </span>
                        </div>
                      )}
                      {dialogue.chapterReflection && (
                        <p className="italic font-semibold text-[#1e3a8a]" data-testid="dialogue-chapter-reflection">
                          Reflexión: {dialogue.chapterReflection}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-medium text-slate-200 hud-shadow">
                    Espacio / Enter
                  </span>
                  <button
                    type="button"
                    data-testid="dialogue-next-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      handleAdvance();
                    }}
                    className="game-btn game-btn-gold text-sm sm:text-base px-5 py-2 whitespace-nowrap"
                  >
                    <span>
                      {!isLastBeat
                        ? 'Siguiente'
                        : dialogue.kind === 'era_intro'
                          ? 'Iniciar Misión'
                          : dialogue.kind === 'era_result'
                            ? 'Siguiente Capítulo'
                            : 'Continuar'}
                    </span>
                    <span aria-hidden="true">→</span>
                  </button>
                </div>
              </div>

              <div className="shrink-0 flex flex-col items-center pointer-events-auto">
                <div
                  className="w-24 h-24 sm:w-32 sm:h-32 md:w-36 md:h-36 rounded-xl border-2 border-amber-400 shadow-[0_10px_24px_rgba(0,0,0,0.5)] overflow-hidden"
                  style={{ backgroundColor: activePortrait.frameBg }}
                >
                  <img
                    src={activePortrait.src}
                    alt={currentBeat.speaker}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top block"
                    data-testid="dialogue-portrait-right"
                  />
                </div>
                <span
                  className="mt-1.5 font-game text-xs sm:text-sm font-bold px-3 py-0.5 rounded shadow-md whitespace-nowrap"
                  style={{
                    backgroundColor: currentBeat.accentHex || '#F4C430',
                    color: currentBeat.accentHex === '#F4C430' ? '#0f172a' : '#f8fafc',
                  }}
                >
                  {currentBeat.speaker}
                </span>
              </div>
            </>
          ) : (
            otherBeat &&
            otherPortrait && (
              <div className="hidden md:flex flex-col items-center opacity-75 scale-90 origin-bottom-right">
                <div
                  className="w-24 h-24 rounded-xl border-2 border-white/25 shadow-lg overflow-hidden"
                  style={{ backgroundColor: otherPortrait.frameBg }}
                >
                  <img
                    src={otherPortrait.src}
                    alt={otherBeat.speaker}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top block"
                    data-testid="dialogue-portrait-right"
                  />
                </div>
                <span className="mt-1 text-[11px] font-bold text-slate-100 hud-shadow">
                  {otherBeat.speaker}
                </span>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
