import { BookOpen, ChevronRight, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ERAS } from '../game/eras';
import { historicalAudio, type AudioPlaybackState } from '../game/historicalAudio';
import { PORTRAIT_ASSETS } from '../game/portraits';
import type { ActiveDialogue, OnomatopoeiaSfx, PoliticalChoice } from '../game/types';

interface ComicDialogueModalProps {
  dialogue: ActiveDialogue;
  onDismiss: () => void;
  onSelectChoice: (choice: PoliticalChoice) => void;
  onPlaySfx: (sfx: OnomatopoeiaSfx) => void;
  onOpenSummary: (eraId: string) => void;
}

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
  const era = ERAS.find((e) => e.id === dialogue.eraId);
  const isMemorial = Boolean(era?.isMemorial);

  useEffect(() => historicalAudio.subscribe(setAudioState), []);

  useEffect(() => {
    setBeatIndex(0);
    openedAtRef.current = performance.now();
    historicalAudio.stopNarration();
  }, [dialogue]);

  useEffect(() => {
    if (currentBeat?.sfxType && !isMemorial) {
      onPlaySfx(currentBeat.sfxType);
    }
  }, [dialogue, safeIndex, currentBeat?.sfxType, isMemorial, onPlaySfx]);

  const handleAdvance = () => {
    if (performance.now() - openedAtRef.current < 180) return;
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
        e.preventDefault();
        handleAdvance();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!currentBeat) return null;

  const isLeft = currentBeat.side === 'left';
  const portrait = PORTRAIT_ASSETS[currentBeat.portraitId];
  const narrationLabel = `${currentBeat.speaker}-${safeIndex}`;
  const isReading = audioState.narrating && audioState.narrationLabel === narrationLabel;

  return (
    <div
      className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between safe-hud"
      role="dialog"
      aria-label={dialogue.title}
    >
      {/* Top Floating Minimal Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="floating-glass px-3 py-1 rounded-full text-[11px] font-bold flex items-center gap-2">
          <span className="text-amber-300 font-mono-num">{dialogue.yearTag}</span>
          <span className="text-white truncate max-w-[45vw]">{dialogue.title}</span>
          {beats.length > 1 && (
            <span className="text-slate-300 font-mono-num">
              {safeIndex + 1}/{beats.length}
            </span>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {audioState.speechSupported && (
            <button
              type="button"
              onClick={() =>
                historicalAudio.toggleNarration(
                  `${currentBeat.speaker}: ${currentBeat.quote}`,
                  narrationLabel,
                )
              }
              className={`game-btn w-8 h-8 p-0 ${
                isReading ? 'game-btn-crimson' : 'game-btn-dark'
              }`}
              aria-label="Escuchar"
            >
              {isReading ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-amber-300" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenSummary(dialogue.eraId)}
            className="game-btn game-btn-dark w-8 h-8 p-0"
            aria-label="Resumen"
          >
            <BookOpen className="w-4 h-4 text-sky-300" />
          </button>
        </div>
      </div>

      {/* Bottom Floating Dialogue Strip */}
      <div
        className={`mt-auto w-full max-w-3xl mx-auto flex items-end gap-3 pointer-events-auto ${
          isLeft ? 'flex-row' : 'flex-row-reverse'
        }`}
      >
        <div className="relative shrink-0">
          <img
            src={portrait.src}
            alt={currentBeat.speaker}
            className="w-20 h-20 sm:w-28 sm:h-28 rounded-2xl object-cover object-top border-2 border-amber-400 shadow-2xl"
          />
          {currentBeat.sfxLabel && !isMemorial && (
            <span className="absolute -top-3 -right-2 font-comic text-sm sm:text-base px-2 py-0.5 bg-amber-300 text-red-700 rounded -rotate-6 shadow-lg">
              {currentBeat.sfxLabel}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0 floating-glass rounded-2xl p-3 sm:p-4 shadow-2xl">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="font-game text-xs sm:text-sm font-black text-amber-300 truncate">
              {currentBeat.speaker}
            </span>
            {dialogue.kind !== 'era_decision' && (
              <button
                type="button"
                onClick={handleAdvance}
                className="game-btn game-btn-gold text-[11px] px-3 py-1 shrink-0"
              >
                <span>{isLastBeat ? 'Continuar' : 'Siguiente'}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <p
            onClick={dialogue.kind !== 'era_decision' ? handleAdvance : undefined}
            className="text-xs sm:text-sm text-slate-100 leading-snug font-medium cursor-pointer"
          >
            “{currentBeat.quote}”
          </p>

          {dialogue.consequenceTitle && (
            <div className="mt-2 pt-1.5 border-t border-white/10 text-[11px] font-bold text-emerald-300">
              {dialogue.consequenceTitle}
            </div>
          )}

          {dialogue.kind === 'era_decision' && dialogue.choices && isLastBeat && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {dialogue.choices.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  onClick={() => onSelectChoice(choice)}
                  className={`text-left px-3 py-2 rounded-xl border transition-transform active:scale-95 cursor-pointer ${
                    choice.id === 'honest'
                      ? 'bg-emerald-600/80 border-emerald-300/70 text-white'
                      : 'bg-rose-700/80 border-rose-300/70 text-white'
                  }`}
                >
                  <div className="font-game text-xs font-extrabold leading-tight">
                    {choice.label}
                  </div>
                  {!isMemorial && (
                    <div className="text-[10px] opacity-85 mt-0.5 font-mono-num">
                      {choice.subtitle}
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
