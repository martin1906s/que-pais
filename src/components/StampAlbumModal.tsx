import { BookMarked, Lock, Star } from 'lucide-react';
import { useState } from 'react';
import { ERAS } from '../game/eras';
import { getStampRarity } from '../game/rules';
import type { SaveProgress, StampRarity } from '../game/types';
import { StampArtwork } from './StampArtwork';
import { Modal } from './ui';

interface StampAlbumModalProps {
  open: boolean;
  save: SaveProgress;
  onClose: () => void;
}

const RARITY_STYLE: Record<StampRarity, { label: string; border: string; badge: string }> = {
  oro: {
    label: 'ORO',
    border: 'border-amber-400 bg-amber-500/15 shadow-[0_0_12px_rgba(250,204,21,0.22)]',
    badge: 'bg-amber-400 text-slate-950',
  },
  plata: {
    label: 'PLATA',
    border: 'border-slate-300 bg-slate-300/10',
    badge: 'bg-slate-200 text-slate-950',
  },
  bronce: {
    label: 'BRONCE',
    border: 'border-amber-700/80 bg-amber-900/20',
    badge: 'bg-amber-700 text-amber-100',
  },
};

export function StampAlbumModal({ open, save, onClose }: StampAlbumModalProps) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const unlockedSet = new Set(save.completedEras);
  const unlockedCount = unlockedSet.size;
  const selectedEra = selectedIdx !== null ? ERAS[selectedIdx] : null;
  const selectedStars = selectedIdx !== null ? save.eraStars[selectedIdx] ?? 1 : 0;

  return (
    <Modal open={open} onClose={onClose} title={`Álbum del Ecuador (${unlockedCount}/${ERAS.length})`} icon={BookMarked} size="lg">
      <div className="p-3 space-y-3">
        {/* Progress Bar */}
        <div className="flex items-center gap-3">
          <div className="flex-1 h-2.5 rounded-full bg-white/10 overflow-hidden border border-white/15">
            <div
              className="h-full bg-gradient-to-r from-[var(--ec-yellow)] via-[var(--ec-blue)] to-[var(--ec-red)] transition-all"
              style={{ width: `${Math.round((unlockedCount / ERAS.length) * 100)}%` }}
            />
          </div>
          <span className="text-xs font-mono-num font-bold text-amber-300 shrink-0">
            {Math.round((unlockedCount / ERAS.length) * 100)}%
          </span>
        </div>

        {/* Enlarged Postal Stamp Detail Card (uses unique illustrated landmark art!) */}
        {selectedEra && (
          <div className="rounded-xl border-2 border-amber-400/70 bg-slate-950/90 p-3 flex items-start gap-3">
            <div className="w-24 h-20 rounded-lg overflow-hidden border-2 border-amber-300 shrink-0 bg-slate-900">
              <StampArtwork venue={selectedEra.venue} yearLabel={selectedEra.yearLabel} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono-num font-bold text-amber-300">
                  ESTAMPA #{selectedEra.index + 1} · {selectedEra.yearLabel} · {selectedEra.locationLabel}
                </span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${RARITY_STYLE[getStampRarity(selectedStars)].badge}`}>
                  {RARITY_STYLE[getStampRarity(selectedStars)].label}
                </span>
              </div>
              <h4 className="font-headline uppercase text-base text-white mt-0.5">{selectedEra.title}</h4>
              <p className="text-xs text-white/80 mt-1 leading-snug">{selectedEra.historicalFact}</p>
            </div>
          </div>
        )}

        {/* Illustrated Stamp Grid */}
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 max-h-[46vh] overflow-y-auto pr-1">
          {ERAS.map((era) => {
            const unlocked = unlockedSet.has(era.index);
            const stars = save.eraStars[era.index] ?? (unlocked ? 1 : 0);
            const rarity = getStampRarity(stars);
            const style = RARITY_STYLE[rarity];

            return (
              <button
                key={era.id}
                type="button"
                disabled={!unlocked}
                onClick={() => setSelectedIdx(era.index)}
                className={`rounded-lg border-2 p-1.5 text-left transition flex flex-col justify-between ${
                  unlocked
                    ? `${style.border} hover:scale-[1.02] cursor-pointer`
                    : 'border-white/10 bg-white/[0.03] opacity-55 cursor-not-allowed'
                }`}
              >
                <div className="relative w-full aspect-[5/4] rounded overflow-hidden bg-slate-900/90 border border-white/10">
                  {unlocked ? (
                    <StampArtwork venue={era.venue} yearLabel={era.yearLabel} />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-white/35">
                      <Lock className="w-5 h-5" />
                      <span className="text-[9px] font-mono-num mt-0.5">#{era.index + 1}</span>
                    </div>
                  )}
                  {unlocked && (
                    <span className={`absolute top-1 left-1 text-[8px] font-black px-1 rounded ${style.badge}`}>
                      {style.label}
                    </span>
                  )}
                </div>

                <div className="mt-1.5 px-0.5">
                  <div className="text-[10px] font-bold text-white leading-tight line-clamp-1">
                    {unlocked ? era.title : 'Estampa Bloqueada'}
                  </div>
                  <div className="flex items-center justify-between mt-0.5">
                    <span className="text-[9px] text-white/55 truncate">{era.yearLabel}</span>
                    {unlocked && (
                      <span className="flex items-center gap-0.5">
                        {[1, 2, 3].map((n) => (
                          <Star
                            key={n}
                            className={`w-2.5 h-2.5 ${n <= stars ? 'text-amber-400 fill-amber-400' : 'text-white/20'}`}
                          />
                        ))}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
