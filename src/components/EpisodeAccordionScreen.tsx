import { useState } from 'react';
import { ERA_GROUPS, ERAS } from '../game/eras';
import { DIFFICULTY_CONFIGS } from '../game/skinsAndShop';
import type { DifficultyId, EraGroupId, SaveProgress } from '../game/types';

interface EpisodeAccordionScreenProps {
  save: SaveProgress;
  onSelectDifficulty: (difficulty: DifficultyId) => void;
  onStartEra: (eraIndex: number) => void;
  onOpenSummary: (eraId: string) => void;
  onBack: () => void;
}

export function EpisodeAccordionScreen({
  save,
  onSelectDifficulty,
  onStartEra,
  onOpenSummary,
  onBack,
}: EpisodeAccordionScreenProps) {
  // Strictly chronological order from #01 (1830) to #15 (2025)
  const chronologicalEras = [...ERAS].sort((a, b) => a.sortYear - b.sortYear);
  const [viewMode, setViewMode] = useState<'groups' | 'timeline'>('groups');
  const [openGroup, setOpenGroup] = useState<EraGroupId | null>('republica_1830_1922');
  const [openEraId, setOpenEraId] = useState<string | null>(chronologicalEras[0]?.id ?? null);

  const difficulties: DifficultyId[] = ['facil', 'normal', 'dificil'];

  const renderEraRow = (era: (typeof ERAS)[number], orderNum: number) => {
    const isEraOpen = openEraId === era.id;
    const done = save.completedEras.includes(era.index);

    return (
      <div
        key={era.id}
        className="border-b border-white/10 last:border-b-0"
      >
        <button
          type="button"
          data-testid={`accordion-era-${era.index}`}
          onClick={() => setOpenEraId(isEraOpen ? null : era.id)}
          className="w-full py-3.5 px-2 flex flex-wrap items-center justify-between gap-2 text-left cursor-pointer hover:bg-white/[0.04] transition-colors"
          aria-expanded={isEraOpen}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-mono-num text-xs font-bold text-amber-400 shrink-0 w-24">
              {String(orderNum).padStart(2, '0')} · {era.yearLabel}
            </span>
            <span className="font-game text-base sm:text-lg font-bold text-white leading-tight">
              {era.title}
            </span>
            {done && (
              <span className="text-[11px] font-bold text-emerald-400 shrink-0">
                ✓ Completado
              </span>
            )}
          </div>

          <div className="flex items-center gap-4 shrink-0 text-xs">
            <span className="text-sky-300 font-semibold hidden md:inline">
              {era.missionModeLabel}
            </span>
            <span className="text-slate-400 hidden sm:inline">
              {era.leaderName}
            </span>
            <span className="font-mono-num text-slate-400 font-bold">
              {isEraOpen ? '▲' : '▼'}
            </span>
          </div>
        </button>

        {isEraOpen && (
          <div className="pb-4 pt-1 pl-4 sm:pl-28 pr-2 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="text-xs font-semibold text-amber-300 flex flex-wrap items-center gap-2">
                <span>Escenario 3D: {era.locationLabel}</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-sky-300">Protagonista: {era.leaderName}</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                {era.historicalFact}
              </p>
              <div className="text-xs font-semibold text-emerald-300">
                Misión ({era.missionModeLabel}): {era.missionSummary}
              </div>
              <div className="text-[11px] text-slate-400">
                Enemigos: {era.enemies.map((en) => en.name).join(' · ')}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid={`summary-era-${era.index}`}
                onClick={() => onOpenSummary(era.id)}
                className="game-btn game-btn-blue text-xs sm:text-sm px-4 py-2 whitespace-nowrap"
              >
                Ver Resumen
              </button>
              <button
                type="button"
                data-testid={`play-era-${era.index}`}
                onClick={() => onStartEra(era.index)}
                className="game-btn game-btn-gold text-xs sm:text-sm px-5 py-2 whitespace-nowrap"
              >
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true">
                  <polygon points="6,4 20,12 6,20" />
                </svg>
                <span>Jugar Capítulo</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col bg-[#0a0f1c]/95 px-5 sm:px-10 py-6 overflow-y-auto"
      data-testid="episodes-accordion-screen"
    >
      {/* Top Open Header */}
      <div className="max-w-5xl w-full mx-auto flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/15">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onBack}
            className="game-btn game-btn-dark text-sm px-4 py-2 whitespace-nowrap"
          >
            ← Menú
          </button>
          <div>
            <h1 className="font-game text-2xl sm:text-3xl font-bold text-white leading-none">
              Episodios Históricos (1830 — 2025)
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              15 capítulos cronológicos con protagonistas reales y resumen educativo narrado
            </p>
          </div>
        </div>

        {/* Difficulty Picker (borderless segmented tabs) */}
        <div className="flex items-center gap-1 border-b border-white/15 pb-1">
          {difficulties.map((d) => {
            const cfg = DIFFICULTY_CONFIGS[d];
            const active = save.difficulty === d;
            return (
              <button
                key={d}
                type="button"
                data-testid={`diff-${d}`}
                onClick={() => onSelectDifficulty(d)}
                className={`px-3 py-1.5 text-xs font-game font-bold cursor-pointer transition-colors whitespace-nowrap border-b-2 ${
                  active
                    ? 'border-amber-400 text-amber-300'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                {cfg.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* View Mode Switcher */}
      <div className="max-w-5xl w-full mx-auto mt-4 pb-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-5 text-xs sm:text-sm font-game font-bold">
          <button
            type="button"
            data-testid="view-mode-groups"
            onClick={() => setViewMode('groups')}
            className={`pb-1 border-b-2 transition-colors cursor-pointer ${
              viewMode === 'groups'
                ? 'border-amber-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Acordeón por Épocas (1830 → 2025)
          </button>
          <button
            type="button"
            data-testid="view-mode-timeline"
            onClick={() => setViewMode('timeline')}
            className={`pb-1 border-b-2 transition-colors cursor-pointer ${
              viewMode === 'timeline'
                ? 'border-amber-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Lista Cronológica Completa (01 → 15)
          </button>
        </div>
        <div className="text-xs font-mono-num text-slate-400">
          Completados: {save.completedEras.length}/{ERAS.length}
        </div>
      </div>

      {/* Content (No nested boxes — open typographic accordion separated by hairlines) */}
      <div className="max-w-5xl w-full mx-auto mt-2 pb-12">
        {viewMode === 'timeline' ? (
          <div data-testid="chronological-timeline-list">
            {chronologicalEras.map((era, idx) => renderEraRow(era, idx + 1))}
          </div>
        ) : (
          <div className="divide-y divide-white/15">
            {ERA_GROUPS.map((group, groupIdx) => {
              const groupEras = chronologicalEras.filter((e) => e.groupId === group.id);
              const isGroupOpen = openGroup === group.id;
              const completedInGroup = groupEras.filter((e) =>
                save.completedEras.includes(e.index),
              ).length;

              return (
                <section
                  key={group.id}
                  data-testid={`accordion-group-${group.id}`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenGroup(isGroupOpen ? null : group.id)}
                    className="w-full py-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-white/[0.03] transition-colors"
                    aria-expanded={isGroupOpen}
                  >
                    <div className="flex flex-wrap items-center gap-3 min-w-0">
                      <span
                        className="w-2 h-8 rounded-full shrink-0"
                        style={{ backgroundColor: group.accentHex }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-amber-400">
                          Época {groupIdx + 1} · {group.span}
                        </div>
                        <div className="font-game text-lg sm:text-xl font-bold text-white leading-tight">
                          {group.title}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5 truncate">
                          {group.tagline}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono-num text-xs font-bold text-amber-400">
                        {completedInGroup}/{groupEras.length}
                      </span>
                      <span className="text-sm font-bold text-slate-300">
                        {isGroupOpen ? '▲' : '▼'}
                      </span>
                    </div>
                  </button>

                  {isGroupOpen && (
                    <div className="pl-3 sm:pl-6 pb-3 border-t border-white/10">
                      {groupEras.map((era) => {
                        const orderNum = chronologicalEras.findIndex((x) => x.id === era.id) + 1;
                        return renderEraRow(era, orderNum);
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
