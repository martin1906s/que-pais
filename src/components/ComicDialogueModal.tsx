import { BookOpen, ChevronRight, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ERAS } from '../game/eras';
import { historicalAudio, type AudioPlaybackState } from '../game/historicalAudio';
import { PORTRAIT_ASSETS } from '../game/portraits';
import type { ActiveDialogue, OnomatopoeiaSfx, PoliticalChoice } from '../game/types';
import { Button, Chip, IconButton, Panel, readableOn, useOverlay } from './ui';

/** Tiempo mínimo entre dos avances, para que un doble toque no se salte una frase. */
const ADVANCE_COOLDOWN_MS = 220;

/** Color del papel del globo (debe coincidir con --paper en index.css). */
const PAPER_HEX = '#fdf6e3';
/** Color por defecto si un personaje no define el suyo. */
const DEFAULT_ACCENT = '#034ea2';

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
  // Durante un diálogo «atrás» no pausa ni cierra: se avanza tocando.
  const rootRef = useRef<HTMLDivElement>(null);
  useOverlay(true, null, rootRef);
  const [audioState, setAudioState] = useState<AudioPlaybackState>(() =>
    historicalAudio.getState(),
  );
  const openedAtRef = useRef(performance.now());
  const lastAdvanceRef = useRef(0);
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

  // Se puede avanzar tocando en cualquier parte, salvo cuando ya se muestran las opciones.
  const showChoices = dialogue.kind === 'era_decision' && Boolean(dialogue.choices) && isLastBeat;
  const canTapAdvance = !(dialogue.kind === 'era_decision' && isLastBeat);

  const handleAdvance = () => {
    const now = performance.now();
    if (now - openedAtRef.current < 180) return;
    if (now - lastAdvanceRef.current < ADVANCE_COOLDOWN_MS) return;
    if (!canTapAdvance) return;
    lastAdvanceRef.current = now;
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
  // Color propio de cada personaje: tal cual en el retrato, oscurecido si hace falta en el nombre.
  const accent = currentBeat.accentHex ?? DEFAULT_ACCENT;
  const nameColor = readableOn(accent, PAPER_HEX);

  return (
    <div
      className={`fixed inset-0 z-30 flex flex-col justify-between safe-hud ${
        canTapAdvance ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
      }`}
      ref={rootRef}
      role="dialog"
      aria-label={dialogue.title}
      onClick={canTapAdvance ? handleAdvance : undefined}
    >
      {/* Barra superior: capítulo y progreso */}
      <div className="flex items-center justify-between gap-2">
        <Chip>
          <span className="font-headline text-[15px] text-[var(--ec-yellow)] tracking-wide">
            {dialogue.yearTag}
          </span>
          <span className="truncate max-w-[45vw]">{dialogue.title}</span>
          {beats.length > 1 && (
            <span className="font-mono-num text-white/70">
              {safeIndex + 1}/{beats.length}
            </span>
          )}
        </Chip>

        <div className="pointer-events-auto flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
          {audioState.speechSupported && (
            <IconButton
              icon={isReading ? VolumeX : Volume2}
              label={isReading ? 'Detener narración' : 'Escuchar'}
              active={isReading}
              activeVariant="danger"
              iconClassName={isReading ? undefined : 'text-[var(--ec-yellow)]'}
              onClick={() =>
                historicalAudio.toggleNarration(
                  `${currentBeat.speaker}: ${currentBeat.quote}`,
                  narrationLabel,
                )
              }
            />
          )}
          <IconButton
            icon={BookOpen}
            label="Resumen del capítulo"
            onClick={() => onOpenSummary(dialogue.eraId)}
          />
        </div>
      </div>

      {/* Viñeta inferior: retrato + globo de diálogo */}
      <div
        className={`mt-auto w-full max-w-3xl mx-auto flex items-end gap-3 pointer-events-auto ${
          isLeft ? 'flex-row' : 'flex-row-reverse'
        }`}
      >
        <div className="relative shrink-0">
          <img
            src={portrait.src}
            alt={currentBeat.speaker}
            className="w-20 h-20 sm:w-28 sm:h-28 rounded-lg object-cover object-top border-[3px] border-black shadow-[4px_4px_0_#111]"
            style={{ backgroundColor: accent }}
          />
          {currentBeat.sfxLabel && !isMemorial && (
            <span className="absolute -top-3 -right-3 font-headline uppercase text-[15px] sm:text-[17px] px-2 py-0.5 bg-[var(--ec-red)] text-white border-2 border-black rounded-sm -rotate-6 shadow-[2px_2px_0_#111]">
              {currentBeat.sfxLabel}
            </span>
          )}
        </div>

        <Panel tone="paper" className="flex-1 min-w-0 p-3 sm:p-4">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span
              className="font-headline uppercase tracking-wide text-[16px] sm:text-[18px] truncate"
              style={{ color: nameColor }}
            >
              {currentBeat.speaker}
            </span>
          </div>

          <p className="text-[14px] sm:text-[15px] text-[var(--ink)] leading-snug font-medium">
            “{currentBeat.quote}”
          </p>

          {canTapAdvance && (
            <div className="tap-hint mt-1.5 flex items-center justify-end gap-1 font-headline uppercase tracking-wide text-[13px] text-[var(--ec-red)]">
              <span>{isLastBeat ? 'Toca en cualquier parte para cerrar' : 'Toca en cualquier parte para continuar'}</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </div>
          )}

          {dialogue.consequenceTitle && (
            <div className="mt-2 pt-1.5 border-t-2 border-dashed border-black/20 text-[13px] font-bold text-[#1f7a45]">
              {dialogue.consequenceTitle}
            </div>
          )}

          {showChoices && dialogue.choices && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {dialogue.choices.map((choice) => (
                <Button
                  key={choice.id}
                  variant={choice.id === 'honest' ? 'success' : 'danger'}
                  size="sm"
                  onClick={() => onSelectChoice(choice)}
                  className="h-auto! min-h-12 py-2 flex-col items-start! text-left normal-case gap-0.5"
                >
                  <span className="text-[15px] leading-tight">{choice.label}</span>
                  {!isMemorial && (
                    <span className="font-mono-num text-[12px] opacity-90 tracking-normal">
                      {choice.subtitle}
                    </span>
                  )}
                </Button>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
