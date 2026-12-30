import { Angry, BookOpen, Car, Eye, Flame, Hand } from 'lucide-react';
import type { EcuadorVehicleKind } from '../../game/engine/openWorldTraffic';
import type { RadioStationId } from '../../game/radio';
import type { HudSnapshot, VehicleGear } from '../../game/types';
import { VehicleControls } from '../VehicleControls';

type ActiveVehicle = 'bike' | 'kart' | EcuadorVehicleKind;

interface HudPromptStackProps {
  hud: HudSnapshot;
  showTouch: boolean;
  vehicle?: ActiveVehicle;
  marchCost: number;
  megaCost: number;
  healCost: number;
  activeLoreCardOpen: boolean;
  onBoardVehicle?: () => void;
  onUseStall?: () => void;
  onUseAttraction?: () => void;
  onUseChaos?: () => void;
  onUseTransit?: () => void;
  onRevealCoders?: () => void;
  onStartSoapboxRace?: () => void;
  onOpenLoreCard: (card: { title: string; subtitle: string; fact: string } | null) => void;
  onInteract: () => void;
  onGreetPed?: () => void;
  onProvokePed?: () => void;
  onVehicleInput: (kind: 'gas' | 'brake', held: boolean) => void;
  onSetVehicleGear?: (gear: VehicleGear) => void;
  onVehicleHorn: () => void;
  onNextRadio?: (station?: RadioStationId) => void;
  onExitVehicle: () => void;
  onProtestAction: (slot: 1 | 2 | 3) => void;
}

export function HudPromptStack({
  hud,
  showTouch,
  vehicle,
  marchCost,
  megaCost,
  healCost,
  activeLoreCardOpen,
  onBoardVehicle,
  onUseStall,
  onUseAttraction,
  onUseChaos,
  onUseTransit,
  onRevealCoders,
  onStartSoapboxRace,
  onOpenLoreCard,
  onInteract,
  onGreetPed,
  onProvokePed,
  onVehicleInput,
  onSetVehicleGear,
  onVehicleHorn,
  onNextRadio,
  onExitVehicle,
  onProtestAction,
}: HudPromptStackProps) {
  return (
    <div className={`relative z-30 flex flex-col items-center gap-2 mt-auto ${showTouch ? 'mb-16 sm:mb-20' : 'mb-2'}`}>
      <div className="flex items-center gap-2 flex-wrap justify-center">
        {hud.nearbyVehiclePrompt && onBoardVehicle && (
          <button
            type="button"
            onClick={onBoardVehicle}
            className="pointer-events-auto game-btn game-btn-emerald text-xs sm:text-sm px-4 py-1.5 shadow-xl flex items-center gap-1.5"
          >
            <Car className="w-4 h-4" />
            <span>{hud.nearbyVehiclePrompt}</span>
          </button>
        )}
        {hud.nearbyStallPrompt && onUseStall && (
          <button
            type="button"
            onClick={onUseStall}
            className="pointer-events-auto game-btn game-btn-blue text-xs sm:text-sm px-4 py-1.5 shadow-xl"
          >
            {hud.nearbyStallPrompt}
          </button>
        )}
        {hud.nearbyAttractionPrompt && onUseAttraction && (
          <button
            type="button"
            onClick={onUseAttraction}
            className="pointer-events-auto game-btn game-btn-gold text-xs sm:text-sm px-4 py-1.5 shadow-xl"
          >
            {hud.nearbyAttractionPrompt}
          </button>
        )}
        {hud.nearbyChaosPrompt && onUseChaos && (
          <button
            type="button"
            onClick={onUseChaos}
            className="pointer-events-auto game-btn game-btn-blue text-xs sm:text-sm px-4 py-1.5 shadow-xl"
          >
            {hud.nearbyChaosPrompt}
          </button>
        )}
        {hud.nearbyTransitPrompt && onUseTransit && (
          <button
            type="button"
            onClick={onUseTransit}
            className="pointer-events-auto game-btn game-btn-emerald text-xs sm:text-sm px-4 py-1.5 shadow-xl"
          >
            {hud.nearbyTransitPrompt}
          </button>
        )}
        {hud.nearCoders && onRevealCoders && (
          <button
            type="button"
            onClick={onRevealCoders}
            className="pointer-events-auto floating-glass px-4 py-1.5 rounded-full text-xs sm:text-sm font-black text-fuchsia-200 border-fuchsia-400/70 bg-fuchsia-950/75 flex items-center gap-1.5 shadow-xl"
          >
            <Eye className="w-4 h-4 text-fuchsia-300" />
            <span>Ver</span>
          </button>
        )}
        {hud.nearSoapboxStart && onStartSoapboxRace && (
          <button
            type="button"
            onClick={onStartSoapboxRace}
            className="pointer-events-auto floating-glass px-4 py-1.5 rounded-full text-xs sm:text-sm font-black text-amber-200 border-amber-400/70 bg-rose-950/80 flex items-center gap-1.5 shadow-xl"
          >
            <Flame className="w-4 h-4 text-amber-300" />
            <span>Iniciar Bajada en Coches de Madera</span>
          </button>
        )}
        {hud.nearbyLorePlaque && !activeLoreCardOpen && (
          <button
            type="button"
            onClick={() => onOpenLoreCard(hud.nearbyLorePlaque ?? null)}
            className="pointer-events-auto floating-glass px-3.5 py-1.5 rounded-full text-xs font-bold text-amber-200 border-amber-400/60 bg-slate-950/80 flex items-center gap-1.5 shadow-lg"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-300" />
            <span>Historia: {hud.nearbyLorePlaque.title}</span>
          </button>
        )}
        {hud.nearbyPrompt && !hud.timingGame?.active && (
          <button
            type="button"
            onClick={onInteract}
            className="pointer-events-auto game-btn game-btn-gold text-xs sm:text-sm px-4 py-1.5 shadow-xl"
          >
            {hud.nearbyPrompt}
          </button>
        )}
        {hud.isFreeRoam && hud.nearbyPed && !vehicle && (
          <>
            <button
              type="button"
              onClick={onGreetPed}
              className="pointer-events-auto game-btn game-btn-emerald text-xs px-3 py-1.5 shadow-xl flex items-center gap-1"
            >
              <Hand className="w-3.5 h-3.5" />
              <span>Saludar</span>
            </button>
            <button
              type="button"
              onClick={onProvokePed}
              className="pointer-events-auto game-btn game-btn-crimson text-xs px-3 py-1.5 shadow-xl flex items-center gap-1"
            >
              <Angry className="w-3.5 h-3.5" />
              <span>Cachondear</span>
            </button>
          </>
        )}
      </div>

      {!showTouch && vehicle && (
        <VehicleControls
          vehicle={vehicle}
          touch={false}
          gear={hud.vehicleGear}
          radioLabel={hud.radio?.freq}
          onInput={onVehicleInput}
          onSetGear={onSetVehicleGear}
          onHorn={onVehicleHorn}
          onNextRadio={onNextRadio}
          onExit={onExitVehicle}
        />
      )}
      {!showTouch && !vehicle && (
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button type="button" onClick={onInteract} className="game-btn game-btn-blue text-xs px-3 py-1.5">
            Voz / Usar
          </button>
          {!hud.isMemorial && (
            <>
              <button
                type="button"
                disabled={hud.walletPlatica < marchCost || hud.marchReadyRatio < 0.99}
                onClick={() => onProtestAction(1)}
                className="game-btn game-btn-emerald text-xs px-3 py-1.5"
              >
                Marcha ${marchCost}
              </button>
              <button
                type="button"
                disabled={hud.walletPlatica < megaCost || hud.megaReadyRatio < 0.99}
                onClick={() => onProtestAction(2)}
                className="game-btn game-btn-crimson text-xs px-3 py-1.5"
              >
                Cacerolazo ${megaCost}
              </button>
              <button
                type="button"
                disabled={hud.walletPlatica < healCost || hud.healReadyRatio < 0.99}
                onClick={() => onProtestAction(3)}
                className="game-btn game-btn-gold text-xs px-3 py-1.5"
              >
                Encebollado ${healCost}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
