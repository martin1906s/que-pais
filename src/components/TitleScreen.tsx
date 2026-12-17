import { useEffect, useState } from 'react';
import { ERAS } from '../game/eras';
import {
  HIMNO_NACIONAL_CLIP,
  historicalAudio,
  type AudioPlaybackState,
} from '../game/historicalAudio';
import { DIFFICULTY_CONFIGS, getSkinById } from '../game/skinsAndShop';
import type { DifficultyId, SaveProgress } from '../game/types';

interface TitleScreenProps {
  save: SaveProgress;
  onStart: (eraIndex: number) => void;
  onOpenEpisodes: () => void;
  onOpenShop: () => void;
  onSelectDifficulty: (difficulty: DifficultyId) => void;
}

const ENEMY_FIELD_GUIDE = [
  {
    name: 'Pipones y Burócratas',
    tag: 'Perseguidor',
    accent: '#fbbf24',
    desc: 'Te persiguen por el escenario para bloquearte y quitarte Aguante.',
    counter: 'Atúrdelos con [E] Denuncia o esquiva con [Shift].',
  },
  {
    name: 'Escuadrones y Represores',
    tag: 'Embestida',
    accent: '#f87171',
    desc: 'Se preparan con un aro de alerta y lanzan una carga rápida hacia ti.',
    counter: 'Salta con [Espacio] o frena su embestida con [2] Cacerolazo.',
  },
  {
    name: 'Censores y Trolls',
    tag: 'Distancia',
    accent: '#60a5fa',
    desc: 'Disparan desinformación y bloquean micrófonos o zonas de protesta.',
    counter: 'Rompe sus proyectiles con [E] y convoca [1] Marcha aliada.',
  },
];

export function TitleScreen({
  save,
  onStart,
  onOpenEpisodes,
  onOpenShop,
  onSelectDifficulty,
}: TitleScreenProps) {
  const [guideTab, setGuideTab] = useState<'controls' | 'enemies'>('controls');
  const [audioState, setAudioState] = useState<AudioPlaybackState>(() =>
    historicalAudio.getState(),
  );
  const currentSkin = getSkinById(save.selectedSkinId);
  const difficulties: DifficultyId[] = ['facil', 'normal', 'dificil'];

  useEffect(() => {
    return historicalAudio.subscribe(setAudioState);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStart(0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart]);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-5 sm:p-8 lg:p-10">
      {/* Subtle atmospheric left & right scrims so borderless typography reads crisply over sunlit 3D Carondelet */}
      <div
        className="fixed inset-y-0 left-0 w-full md:w-[560px] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(8,12,22,0.88) 0%, rgba(8,12,22,0.52) 66%, rgba(8,12,22,0) 100%)',
        }}
      />
      <div
        className="fixed inset-y-0 right-0 hidden lg:block lg:w-[440px] pointer-events-none"
        style={{
          background:
            'linear-gradient(270deg, rgba(8,12,22,0.86) 0%, rgba(8,12,22,0.52) 68%, rgba(8,12,22,0) 100%)',
        }}
      />

      {/* Main Split: Open Borderless Left Hero + Open Borderless Right Campaign Guide */}
      <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 my-auto">
        {/* LEFT COLUMN: Title Typography & Game Actions */}
        <div className="max-w-md w-full pointer-events-auto">
          {/* Ecuadorian tricolor hairline accent */}
          <div className="flex w-36 h-1.5 rounded-full overflow-hidden mb-3 shadow-md">
            <span className="flex-[2] bg-amber-400" />
            <span className="flex-1 bg-blue-600" />
            <span className="flex-1 bg-red-600" />
          </div>

          <div className="font-mono-num text-xs font-bold tracking-[0.22em] text-amber-300 uppercase hud-shadow">
            ECUADOR · 1830 — 2025 · 15 EPISODIOS REALES
          </div>

          <h1 className="font-game text-4xl sm:text-6xl font-bold text-white leading-[0.95] tracking-tight mt-1.5 hud-shadow">
            CRÓNICAS DE{' '}
            <span className="block text-amber-400">CARONDELET</span>
          </h1>

          <p className="mt-3 text-slate-100 text-sm sm:text-[15px] font-medium leading-relaxed max-w-sm hud-shadow">
            Recorre la historia política del Ecuador con sus protagonistas reales, escenarios 3D, decisiones con consecuencias y resúmenes narrados.
          </p>

          {/* Primary Actions */}
          <div className="mt-5 flex flex-col gap-2.5 max-w-sm">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onStart(0);
              }}
              className="game-btn game-btn-gold w-full text-lg sm:text-xl px-6 py-3 tracking-wider uppercase"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current shrink-0" aria-hidden="true">
                <polygon points="6,4 20,12 6,20" />
              </svg>
              <span>Iniciar Historia · 1830</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="open-episodes-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenEpisodes();
                }}
                className="game-btn game-btn-dark text-sm sm:text-base px-4 py-2.5 whitespace-nowrap"
              >
                <span>Episodios ({ERAS.length})</span>
              </button>

              <button
                type="button"
                data-testid="open-shop-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenShop();
                }}
                className="game-btn game-btn-blue text-sm sm:text-base px-4 py-2.5 whitespace-nowrap"
              >
                <span>Tienda · ${save.walletPlatica}</span>
              </button>
            </div>
          </div>

          {/* Open Difficulty Strip & National Anthem Control */}
          <div className="mt-5 pt-4 border-t border-white/15 max-w-sm space-y-3">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-300 shrink-0 hud-shadow">
                Dificultad
              </span>
              <div className="flex items-center gap-1.5 flex-1">
                {difficulties.map((d) => {
                  const cfg = DIFFICULTY_CONFIGS[d];
                  const active = save.difficulty === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      data-testid={`title-diff-${d}`}
                      onClick={() => onSelectDifficulty(d)}
                      className={`game-btn flex-1 text-xs py-1.5 px-2 whitespace-nowrap ${
                        active ? 'game-btn-gold' : 'game-btn-dark opacity-85'
                      }`}
                    >
                      {cfg.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-200 hud-shadow">
              <div>
                <span>Traje: <strong className="text-amber-300">{currentSkin.name}</strong></span>
                <span aria-hidden="true" className="mx-2 text-slate-500">·</span>
                <span>Récord: <strong className="font-mono-num text-white">{save.bestScore}</strong></span>
              </div>

              <button
                type="button"
                data-testid="title-anthem-btn"
                onClick={() => historicalAudio.toggleAnthem()}
                className={`text-xs font-game font-bold uppercase tracking-wide px-2.5 py-1 rounded border transition-colors cursor-pointer ${
                  audioState.anthemPlaying
                    ? 'border-red-400 text-red-200 bg-red-950/60'
                    : 'border-amber-400/50 text-amber-300 hover:bg-amber-400/15'
                }`}
              >
                {audioState.anthemPlaying
                  ? '■ Detener Himno'
                  : audioState.anthemLoading
                    ? 'Cargando Himno...'
                    : `♪ ${HIMNO_NACIONAL_CLIP.shortLabel}`}
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Open Borderless Campaign Guide (NO card-in-card clutter) */}
        <aside
          className="w-full max-w-[350px] pointer-events-auto lg:pl-6 lg:border-l lg:border-white/15"
          aria-label="Instrucciones de juego y guía de enemigos"
          data-testid="start-instructions-panel"
        >
          <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-white/20">
            <h2 className="font-game text-sm font-bold text-amber-400 tracking-widest uppercase hud-shadow">
              GUÍA DE CAMPAÑA
            </h2>
            <div className="flex items-center gap-3 text-xs font-game font-bold">
              <button
                type="button"
                data-testid="guide-tab-controls"
                onClick={() => setGuideTab('controls')}
                className={`pb-0.5 border-b-2 transition-colors cursor-pointer hud-shadow ${
                  guideTab === 'controls'
                    ? 'border-amber-400 text-amber-300'
                    : 'border-transparent text-slate-300 hover:text-white'
                }`}
              >
                Controles
              </button>
              <button
                type="button"
                data-testid="guide-tab-enemies"
                onClick={() => setGuideTab('enemies')}
                className={`pb-0.5 border-b-2 transition-colors cursor-pointer hud-shadow ${
                  guideTab === 'enemies'
                    ? 'border-red-400 text-red-300'
                    : 'border-transparent text-slate-300 hover:text-white'
                }`}
              >
                Enemigos
              </button>
            </div>
          </div>

          {guideTab === 'controls' ? (
            <div className="mt-3.5 space-y-3 text-xs hud-shadow">
              <div className="grid grid-cols-2 gap-y-2 gap-x-3 text-slate-100">
                <div className="flex items-center gap-2">
                  <span className="game-keycap">WASD</span>
                  <span className="font-semibold">Moverse</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="game-keycap">ESP</span>
                  <span className="font-semibold">Saltar</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="game-keycap">SHIFT</span>
                  <span className="font-semibold">Pique esquivo</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="game-keycap">E</span>
                  <span className="font-semibold">Denuncia / Vigilia</span>
                </div>
              </div>

              <div className="pt-3 border-t border-white/15 space-y-1.5 text-slate-100">
                <div className="font-game text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                  Acciones y Estudio
                </div>
                <div className="flex items-center justify-between">
                  <span><span className="game-keycap mr-1.5">1</span>Convocar Marcha aliada</span>
                  <span className="font-mono-num text-emerald-300 font-bold">$50</span>
                </div>
                <div className="flex items-center justify-between">
                  <span><span className="game-keycap mr-1.5">2</span>Cacerolazo expansivo</span>
                  <span className="font-mono-num text-red-300 font-bold">$65</span>
                </div>
                <div className="flex items-center justify-between">
                  <span><span className="game-keycap mr-1.5">3</span>Encebollado (+2 Aguante)</span>
                  <span className="font-mono-num text-amber-300 font-bold">$40</span>
                </div>
                <div className="flex items-center justify-between">
                  <span><span className="game-keycap mr-1.5">H</span>Resumen Histórico narrado</span>
                  <span className="text-[11px] text-sky-300 font-semibold">Educativo</span>
                </div>
                <div className="flex items-center justify-between">
                  <span><span className="game-keycap mr-1.5">R</span>Himno Nacional del Ecuador</span>
                  <span className="text-[11px] text-amber-300 font-semibold">Oficial</span>
                </div>
              </div>

              <p className="pt-3 border-t border-white/15 text-[11.5px] text-slate-200 leading-relaxed">
                Cada episodio ofrece dinámicas distintas (defender zonas, escoltar ciudadanos, vigilia o desmontar corrupción) y cada decisión honesta o corrupta altera los capítulos siguientes.
              </p>
            </div>
          ) : (
            <div className="mt-3.5 divide-y divide-white/15 text-xs hud-shadow" data-testid="enemies-guide-list">
              {ENEMY_FIELD_GUIDE.map((enemy) => (
                <div key={enemy.name} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-game font-bold text-sm text-white">{enemy.name}</span>
                    <span
                      className="text-[10px] font-mono-num font-bold uppercase tracking-wide"
                      style={{ color: enemy.accent }}
                    >
                      {enemy.tag}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-slate-200 leading-snug">{enemy.desc}</p>
                  <p className="text-[11px] text-emerald-300 font-semibold leading-snug">
                    Contraataque: {enemy.counter}
                  </p>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* Single Borderless Footer Hint */}
      <div className="relative z-10 self-start text-xs font-medium text-slate-200 tracking-wide hud-shadow">
        WASD Mover · Espacio Saltar · Shift Pique · E Denuncia / Vigilia · H Resumen Histórico · R Himno Nacional
      </div>
    </div>
  );
}
