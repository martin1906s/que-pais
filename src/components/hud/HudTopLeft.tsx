import { Coins, Flame, Shield, Star, Users } from 'lucide-react';
import type { HudSnapshot, VenueTheme } from '../../game/types';
import { WorldMap } from '../WorldMap';
import { HeartIcon } from './hudHelpers';

interface HudTopLeftProps {
  hud: HudSnapshot;
  showMinimap: boolean;
  onFastTravel: (venue: VenueTheme) => void;
}

export function HudTopLeft({ hud, showMinimap, onFastTravel }: HudTopLeftProps) {
  const integrityColor =
    hud.integridad >= 65 ? '#10b981' : hud.integridad <= 35 ? '#ef4444' : '#f59e0b';

  return (
    <div className={`hud-corner shrink-0 ${hud.openWorld || (showMinimap && hud.minimap) ? 'has-map' : ''}`}>
      <div
        className="hud-card"
        role="group"
        aria-label={`Vidas ${hud.hp} de ${hud.maxHp}. Integridad ${Math.round(hud.integridad)}%`}
      >
        <div className="flex items-center gap-[3px]">
          {Array.from({ length: hud.maxHp }).map((_, i) => (
            <HeartIcon key={i} filled={i < hud.hp} />
          ))}
        </div>
        <div className="hud-meter-row">
          <Shield className="w-3.5 h-3.5 shrink-0" style={{ color: integrityColor }} aria-hidden="true" />
          <span className="hud-meter" aria-hidden="true">
            <span
              style={{
                backgroundColor: integrityColor,
                transform: `scaleX(${Math.max(0.03, hud.integridad / 100)})`,
              }}
            />
          </span>
          <span className="hud-meter-value">{Math.round(hud.integridad)}%</span>
        </div>
        {!hud.isMemorial && (
          <>
            <div className={`hud-meter-row ${hud.ultimateRatio >= 0.99 ? 'is-ready' : ''}`}>
              <Flame className="w-3.5 h-3.5 shrink-0 text-[var(--ec-yellow)]" aria-hidden="true" />
              <span className="hud-meter hud-meter-fury" aria-hidden="true">
                <span style={{ transform: `scaleX(${Math.max(0.02, hud.ultimateRatio)})` }} />
              </span>
              <span className="hud-meter-value">
                {hud.ultimateRatio >= 0.99 ? '¡YA!' : `${Math.round(hud.ultimateRatio * 100)}%`}
              </span>
            </div>
            <div className="hud-stats font-mono-num">
              <span className="text-[#7ee2a8]" data-testid="hud-wallet" aria-label={`Plata ${hud.walletPlatica} dólares`}>
                <Coins className="w-3.5 h-3.5" aria-hidden="true" />${hud.walletPlatica}
              </span>
              <span className="text-[var(--ec-yellow)]" aria-label={`Puntos ${hud.score}`}>
                <Star className="w-3.5 h-3.5" aria-hidden="true" />{hud.score}
              </span>
              {hud.alliesCount > 0 && (
                <span className="text-[#8cc8ff]" aria-label={`Aliados ${hud.alliesCount}`}>
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />{hud.alliesCount}
                </span>
              )}
            </div>
          </>
        )}
      </div>

      {hud.openWorld && <WorldMap world={hud.openWorld} onFastTravel={onFastTravel} />}

      {showMinimap && hud.minimap && (
        <div className="hud-map" aria-hidden="true">
          <div className="hud-map-inner">
            <span className="hud-map-north">N</span>
            {hud.minimap.enemies.map((en, i) => {
              const dx = ((en.x - hud.minimap!.px) / 24) * 28;
              const dz = ((en.z - hud.minimap!.pz) / 24) * 28;
              return (
                <span
                  key={i}
                  className="hud-map-enemy"
                  style={{ left: `${50 + Math.max(-40, Math.min(40, dx))}%`, top: `${50 + Math.max(-40, Math.min(40, dz))}%` }}
                />
              );
            })}
            {hud.minimap.target && (
              <Star
                className="hud-map-target"
                style={{
                  left: `${50 + Math.max(-38, Math.min(38, ((hud.minimap.target.x - hud.minimap.px) / 24) * 28))}%`,
                  top: `${50 + Math.max(-38, Math.min(38, ((hud.minimap.target.z - hud.minimap.pz) / 24) * 28))}%`,
                }}
              />
            )}
            <svg
              viewBox="0 0 20 20"
              className="hud-map-player"
              style={{ transform: `translate(-50%, -50%) rotate(${Math.PI - hud.minimap.facing}rad)` }}
            >
              <path d="M10 2 17 17 10 13 3 17Z" fill="var(--ec-yellow)" stroke="#111" strokeWidth="2" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
      )}
    </div>
  );
}
