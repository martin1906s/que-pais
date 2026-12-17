import { useEffect, useState } from 'react';
import {
  historicalAudio,
  type AudioPlaybackState,
} from '../game/historicalAudio';
import { computeAdjustedActionCost } from '../game/rules';
import { getPlayerUpgradeModifiers } from '../game/skinsAndShop';
import type { HudSnapshot, ShopUpgradeId } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  unlockedUpgrades: ShopUpgradeId[];
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenSummary: () => void;
  onInteract: () => void;
  onProtestAction: (slot: 1 | 2 | 3) => void;
  onToggleAnthem: () => void;
}

function HeartCrestIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 sm:w-6 sm:h-6 drop-shadow-[0_2px_4px_rgba(0,0,0,0.75)]" aria-hidden="true">
      <path
        d="M12 21.2 4.2 13.8C2.1 11.7 2.1 8.2 4.3 6.1c2-2 5.3-1.8 7.2.4l.5.6.5-.6c1.9-2.2 5.2-2.4 7.2-.4 2.2 2.1 2.2 5.6.1 7.7L12 21.2z"
        fill={filled ? '#ef4444' : '#1e293b'}
        stroke="#0f172a"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {filled && (
        <path
          d="M6.8 8.3c.7-.8 1.9-.9 2.7-.2"
          fill="none"
          stroke="#fde047"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function GameHud({
  hud,
  unlockedUpgrades,
  muted,
  onToggleMute,
  onPause,
  onOpenSummary,
  onInteract,
  onProtestAction,
  onToggleAnthem,
}: GameHudProps) {
  const [audioState, setAudioState] = useState<AudioPlaybackState>(() =>
    historicalAudio.getState(),
  );

  useEffect(() => {
    return historicalAudio.subscribe(setAudioState);
  }, []);

  const integrityColor =
    hud.integridad >= 65 ? '#10b981' : hud.integridad <= 35 ? '#ef4444' : '#f59e0b';
  const integrityLabel =
    hud.integridad >= 65 ? 'Del Pueblo' : hud.integridad <= 35 ? 'Comprometida' : 'Equilibrada';

  const mods = getPlayerUpgradeModifiers(unlockedUpgrades);
  const marchCost = computeAdjustedActionCost(
    Math.round(50 * mods.protestCostMult),
    hud.protestCostModifier,
  );
  const megaCost = computeAdjustedActionCost(
    Math.round(65 * mods.protestCostMult),
    hud.protestCostModifier,
  );
  const healCost = 40;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-5">
      {/* Subtle top & bottom gradient scrims so open borderless HUD stays crisp over sunlit 3D */}
      <div
        className="fixed inset-x-0 top-0 h-32 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(8,12,22,0.72) 0%, rgba(8,12,22,0.28) 58%, rgba(8,12,22,0) 100%)',
        }}
      />
      <div
        className="fixed inset-x-0 bottom-0 h-28 pointer-events-none"
        style={{
          background:
            'linear-gradient(0deg, rgba(8,12,22,0.74) 0%, rgba(8,12,22,0.28) 56%, rgba(8,12,22,0) 100%)',
        }}
      />

      {(hud.hp <= 2 || hud.blackoutDark) && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow:
              hud.hp <= 2
                ? 'inset 0 0 95px rgba(220, 38, 38, 0.55)'
                : 'inset 0 0 110px rgba(10, 14, 28, 0.72)',
          }}
        />
      )}

      {/* TOP ROW: Open Borderless Spatial HUD */}
      <div className="relative z-10 flex items-start justify-between gap-4">
        {/* Top-Left: Aguante + Lealtad + Platica + Active Consequence */}
        <div className="flex flex-col gap-1.5 min-w-[200px] sm:min-w-[260px] max-w-[300px] hud-shadow">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-0.5" aria-label={`Aguante ${hud.hp} de ${hud.maxHp}`}>
              {Array.from({ length: hud.maxHp }).map((_, i) => (
                <HeartCrestIcon key={i} filled={i < hud.hp} />
              ))}
            </div>
            <span className="font-mono-num text-xs font-bold text-amber-300 whitespace-nowrap">
              {hud.score} pts
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-100">
            <span className="truncate">Integridad · {integrityLabel}</span>
            <span className="font-mono-num text-white shrink-0">{hud.integridad}%</span>
          </div>
          <div className="w-full h-1.5 bg-slate-950/80 rounded-full overflow-hidden">
            <div
              className="h-full transition-transform duration-150 origin-left"
              style={{
                backgroundColor: integrityColor,
                transform: `scaleX(${Math.max(0.03, hud.integridad / 100)})`,
              }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold text-slate-100">
            <span className="font-mono-num text-emerald-300" data-testid="hud-wallet">
              ${hud.walletPlatica}
            </span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="font-mono-num">Pueblo {hud.popularidad}</span>
            {hud.alliesCount > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="text-sky-300">+{hud.alliesCount} Aliados</span>
              </>
            )}
          </div>

          {hud.activeConsequenceLabel && (
            <div
              className="text-[11px] font-semibold text-amber-300 leading-snug border-l-2 border-amber-400 pl-2 mt-0.5"
              data-testid="hud-consequence-note"
            >
              {hud.activeConsequenceLabel}
            </div>
          )}
        </div>

        {/* Top-Right: Open Mission Readout + Compact Utility Buttons */}
        <div className="flex items-start gap-3">
          <div className="text-right max-w-[230px] sm:max-w-[380px] hud-shadow">
            <div className="flex items-center justify-end gap-2">
              <span className="font-game text-sm sm:text-base font-bold text-amber-400 whitespace-nowrap">
                {hud.yearLabel} · {hud.eraIndex + 1}/{hud.eraCount}
              </span>
              <span
                className="font-mono-num text-xs sm:text-sm font-bold text-emerald-300 whitespace-nowrap shrink-0"
                data-testid="hud-objectives"
              >
                {hud.objectivesCollected}/{hud.objectivesTotal}
              </span>
            </div>
            <div className="flex items-center justify-end gap-1.5 text-[11px] mt-0.5">
              <span className="font-bold text-sky-300 shrink-0">{hud.missionModeLabel}</span>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span
                className="font-semibold text-slate-100 truncate"
                data-testid="hud-location"
              >
                {hud.locationLabel}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] sm:text-xs text-slate-200 leading-snug line-clamp-2">
              {hud.missionSummary}
            </p>
            {hud.blackoutDark && (
              <div className="mt-1 text-[11px] font-bold text-red-300">
                Corte eléctrico activo: sigue las balizas luminosas.
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-summary-btn"
              aria-label="Abrir resumen histórico detallado (H)"
              title="Resumen Histórico [H]"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSummary();
              }}
              className="game-btn game-btn-blue text-xs px-3 h-9 whitespace-nowrap"
            >
              <span className="game-keycap">H</span>
              <span className="hidden sm:inline">Resumen</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-anthem-btn"
              aria-label="Reproducir o detener Himno Nacional (R)"
              title="Himno Nacional del Ecuador [R]"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleAnthem();
              }}
              className={`game-btn text-xs px-3 h-9 whitespace-nowrap ${
                audioState.anthemPlaying ? 'game-btn-crimson' : 'game-btn-dark'
              }`}
            >
              <span className="game-keycap">R</span>
              <span className="hidden md:inline">
                {audioState.anthemPlaying ? 'Detener Himno' : 'Himno'}
              </span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Activar sonido (M)' : 'Silenciar sonido (M)'}
              title={muted ? 'Activar sonido [M]' : 'Silenciar [M]'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className={`game-btn w-9 h-9 p-0 ${muted ? 'game-btn-crimson' : 'game-btn-dark'}`}
            >
              {muted ? (
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M11 5 6 9H3v6h3l5 4V5z" />
                  <path d="m22 9-6 6M16 9l6 6" strokeLinecap="round" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M11 5 6 9H3v6h3l5 4V5z" />
                  <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" strokeLinecap="round" />
                </svg>
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Pausar juego (Esc)"
              title="Pausa [Esc]"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="game-btn game-btn-gold w-9 h-9 p-0"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* CENTER DYNAMIC MISSION INDICATORS (Defense Zone / Vigil Channeling / Callouts) */}
      <div className="relative z-10 flex flex-col items-center gap-2 mt-2">
        {audioState.anthemPlaying && (
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-300 hud-shadow">
            <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
              <span className="w-0.5 h-full bg-amber-400 eq-bar" />
              <span className="w-0.5 h-full bg-amber-400 eq-bar" style={{ animationDelay: '0.18s' }} />
              <span className="w-0.5 h-full bg-amber-400 eq-bar" style={{ animationDelay: '0.35s' }} />
            </span>
            <span>Himno Nacional del Ecuador</span>
          </div>
        )}

        {hud.zoneActive && hud.zoneLabel && (
          <div
            className="w-full max-w-md mt-2 px-3.5 py-2 rounded-lg bg-slate-950/75 border border-amber-400/35"
            data-testid="hud-defense-zone-bar"
          >
            <div className="flex items-center justify-between text-xs font-game font-bold text-amber-300 mb-1.5">
              <span>{hud.zoneLabel}</span>
              <span className="font-mono-num text-white">
                {Math.round(hud.zoneProgress * 100)}%
              </span>
            </div>
            <div className="w-full h-2.5 bg-slate-900 rounded-full overflow-hidden border border-white/15">
              <div
                className="h-full bg-gradient-to-r from-amber-400 via-emerald-400 to-sky-400 transition-transform duration-100 origin-left"
                style={{ transform: `scaleX(${Math.max(0.02, hud.zoneProgress)})` }}
              />
            </div>
          </div>
        )}

        {hud.channelProgress > 0 && hud.channelTargetLabel && (
          <div
            className="w-full max-w-xs px-2 hud-shadow"
            data-testid="hud-channel-bar"
          >
            <div className="flex items-center justify-between text-xs font-game font-bold text-emerald-300 mb-1">
              <span>Mantén [E] · {hud.channelTargetLabel}</span>
              <span className="font-mono-num">{Math.round(hud.channelProgress * 100)}%</span>
            </div>
            <div className="w-full h-2 bg-slate-950/85 rounded-full overflow-hidden border border-emerald-400/50">
              <div
                className="h-full bg-emerald-400 origin-left"
                style={{ transform: `scaleX(${Math.max(0.02, hud.channelProgress)})` }}
              />
            </div>
          </div>
        )}

        {hud.activeCallout && (
          <div key={hud.activeCallout.id} className="flex items-center gap-2.5">
            {hud.activeCallout.sfxLabel && (
              <span className="font-comic text-2xl sm:text-3xl px-2.5 py-0.5 bg-[#fde047] text-[#d62828] border-2 border-[#0f172a] rounded-md shadow-lg -rotate-6">
                {hud.activeCallout.sfxLabel}
              </span>
            )}
            <div
              className="px-4 py-1 font-game font-bold text-sm sm:text-base tracking-wider rounded-md shadow-lg"
              style={{
                backgroundColor: hud.activeCallout.color,
                color:
                  hud.activeCallout.color === '#D62828' || hud.activeCallout.color === '#1D4ED8'
                    ? '#f8fafc'
                    : '#0f172a',
              }}
            >
              {hud.activeCallout.text}
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM ROW: Contextual Prompt + Sleek Open Action Strip */}
      <div className="relative z-10 flex flex-col items-center gap-2.5 mt-auto">
        {hud.nearbyPrompt && (
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onInteract();
            }}
            className="pointer-events-auto game-btn game-btn-gold text-sm px-5 py-1.5"
          >
            {hud.nearbyPrompt}
          </button>
        )}

        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 pr-1 text-slate-100 font-semibold hud-shadow">
            <span className="game-keycap">SHIFT</span>
            <span>Pique</span>
            <div className="w-8 h-1.5 bg-slate-900/80 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-400 origin-left"
                style={{ transform: `scaleX(${hud.dashReadyRatio})` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onInteract();
            }}
            className="game-btn game-btn-blue text-xs px-3 py-1.5 whitespace-nowrap"
          >
            <span className="game-keycap">E</span>
            <span>Denuncia</span>
          </button>

          <button
            type="button"
            data-testid="protest-btn-1"
            disabled={hud.walletPlatica < marchCost || hud.marchReadyRatio < 0.99}
            onClick={(e) => {
              e.currentTarget.blur();
              onProtestAction(1);
            }}
            className={`game-btn text-xs px-3 py-1.5 whitespace-nowrap ${
              hud.walletPlatica >= marchCost && hud.marchReadyRatio >= 0.99
                ? 'game-btn-emerald'
                : 'game-btn-dark'
            }`}
          >
            <span className="game-keycap">1</span>
            <span>Marcha ${marchCost}</span>
          </button>

          <button
            type="button"
            data-testid="protest-btn-2"
            disabled={hud.walletPlatica < megaCost || hud.megaReadyRatio < 0.99}
            onClick={(e) => {
              e.currentTarget.blur();
              onProtestAction(2);
            }}
            className={`game-btn text-xs px-3 py-1.5 whitespace-nowrap ${
              hud.walletPlatica >= megaCost && hud.megaReadyRatio >= 0.99
                ? 'game-btn-crimson'
                : 'game-btn-dark'
            }`}
          >
            <span className="game-keycap">2</span>
            <span>Cacerolazo ${megaCost}</span>
          </button>

          <button
            type="button"
            data-testid="protest-btn-3"
            disabled={hud.walletPlatica < healCost || hud.healReadyRatio < 0.99}
            onClick={(e) => {
              e.currentTarget.blur();
              onProtestAction(3);
            }}
            className={`game-btn text-xs px-3 py-1.5 whitespace-nowrap ${
              hud.walletPlatica >= healCost && hud.healReadyRatio >= 0.99
                ? 'game-btn-gold'
                : 'game-btn-dark'
            }`}
          >
            <span className="game-keycap">3</span>
            <span>Encebollado ${healCost}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
