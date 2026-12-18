import { ArrowLeft, BookOpen, Check, Compass, Gem, Play, Star } from 'lucide-react';
import { useState } from 'react';
import { ERA_GROUPS, ERAS } from '../game/eras';
import { PORTRAIT_ASSETS } from '../game/portraits';
import type { EraGroupId, SaveProgress } from '../game/types';

interface EpisodeAccordionScreenProps {
  save: SaveProgress;
  onSelectDifficulty: (difficulty: SaveProgress['difficulty']) => void;
  onStartEra: (eraIndex: number) => void;
  onStartFreeRoam: (eraIndex: number) => void;
  onOpenSummary: (eraId: string) => void;
  onBack: () => void;
}

export function EpisodeAccordionScreen({
  save,
  onStartEra,
  onStartFreeRoam,
  onOpenSummary,
  onBack,
}: EpisodeAccordionScreenProps) {
  const [group, setGroup] = useState<EraGroupId | 'all'>('all');
  const [selectedIndex, setSelectedIndex] = useState<number>(
    Math.min(save.highestEraIndex, ERAS.length - 1),
  );

  const visibleEras =
    group === 'all' ? ERAS : ERAS.filter((e) => e.groupId === group);
  const activeEra = ERAS[selectedIndex] ?? ERAS[0];
  const portrait = PORTRAIT_ASSETS[activeEra.leaderPortrait];

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between bg-[#070b15]/82 backdrop-blur-md safe-hud">
      {/* Top Floating Bar: Back + Era Filter Pills */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="game-btn game-btn-dark text-xs px-3.5 py-2 shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Menú</span>
        </button>

        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar floating-glass p-1 rounded-full">
          <button
            type="button"
            onClick={() => setGroup('all')}
            className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer ${
              group === 'all' ? 'bg-amber-400 text-slate-950' : 'text-slate-200'
            }`}
          >
            Todos ({ERAS.length})
          </button>
          {ERA_GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setGroup(g.id)}
              className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                group === g.id ? 'bg-amber-400 text-slate-950' : 'text-slate-200'
              }`}
            >
              {g.title.split(':')[0].split(',')[0]}
            </button>
          ))}
        </div>
      </div>

      {/* Center: Compact Selected Episode Preview + Horizontal Scroll Strip */}
      <div className="my-auto flex flex-col gap-3">
        {/* Selected Episode Spotlight (open borderless row, no box!) */}
        <div className="flex items-center gap-4 px-1">
          <img
            src={portrait.src}
            alt={activeEra.leaderName}
            className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover object-top border-2 border-amber-400/90 shadow-2xl shrink-0"
          />
          <div className="min-w-0 flex-1 hud-shadow">
            <div className="flex items-center gap-2 text-[11px] font-mono-num font-bold text-amber-300">
              <span>{String(activeEra.index + 1).padStart(2, '0')} · {activeEra.yearLabel}</span>
              <span className="text-sky-300 font-sans">· {activeEra.missionModeLabel.split('·')[0]}</span>
              {activeEra.isMemorial && (
                <span className="text-purple-300 font-sans">· Memoria</span>
              )}
            </div>
            <h2 className="font-game text-xl sm:text-3xl font-black text-white leading-tight truncate">
              {activeEra.title}
            </h2>
            <p className="text-xs text-slate-300 truncate mt-0.5">
              {activeEra.leaderName} · {activeEra.locationLabel}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenSummary(activeEra.id)}
              className="game-btn game-btn-dark w-10 h-10 p-0"
              aria-label="Resumen"
            >
              <BookOpen className="w-4 h-4 text-sky-300" />
            </button>
            <button
              type="button"
              onClick={() => onStartFreeRoam(activeEra.index)}
              className="game-btn game-btn-blue text-xs px-3.5 py-2.5"
              title="Turismo Libre (sin enemigos)"
            >
              <Compass className="w-4 h-4" />
              <span className="hidden sm:inline">Pasear</span>
            </button>
            <button
              type="button"
              onClick={() => onStartEra(activeEra.index)}
              className="game-btn game-btn-gold text-xs sm:text-sm px-5 py-2.5 uppercase"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Jugar</span>
            </button>
          </div>
        </div>

        {/* Horizontal Carousel Strip (lightweight tiles, zero heavy nested cards) */}
        <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar py-1 px-1">
          {visibleEras.map((era) => {
            const active = era.index === activeEra.index;
            const done = save.completedEras.includes(era.index);
            const p = PORTRAIT_ASSETS[era.leaderPortrait];
            return (
              <button
                key={era.id}
                type="button"
                onClick={() => setSelectedIndex(era.index)}
                className={`relative shrink-0 w-36 sm:w-44 text-left rounded-2xl overflow-hidden transition-transform cursor-pointer ${
                  active
                    ? 'ring-2 ring-amber-400 scale-[1.03] bg-slate-900/90'
                    : 'bg-slate-900/50 opacity-75 hover:opacity-100'
                }`}
              >
                <div className="relative h-20 sm:h-24 w-full">
                  <img
                    src={p.src}
                    alt={era.title}
                    className="w-full h-full object-cover object-top"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/25 to-transparent" />
                  <span className="absolute top-1.5 left-2 font-mono-num text-[10px] font-bold text-amber-300 hud-shadow">
                    {era.yearLabel}
                  </span>
                  {done && (
                    <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  )}
                </div>
                <div className="px-2.5 py-2">
                  <div className="font-game text-xs font-bold text-white leading-tight line-clamp-1">
                    {era.title}
                  </div>
                  <div className="text-[10px] text-sky-300/90 truncate mt-0.5 flex items-center justify-between gap-1">
                    <span className="truncate">{era.missionModeLabel.split('·')[0]}</span>
                    <span className="inline-flex items-center gap-0.5 shrink-0">
                      {Array.from({ length: 3 }).map((_, sIdx) => (
                        <Star
                          key={sIdx}
                          className={`w-2.5 h-2.5 ${
                            sIdx < (save.eraStars[era.index] ?? (done ? 1 : 0))
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-white/20'
                          }`}
                        />
                      ))}
                      {save.foundRelics.includes(era.id) && (
                        <Gem className="w-2.5 h-2.5 text-yellow-300 fill-yellow-300 ml-0.5" />
                      )}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="h-1" />
    </div>
  );
}
