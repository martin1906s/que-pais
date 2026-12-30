import { BookOpen, Flag, Flame, X } from 'lucide-react';
import type { RefObject } from 'react';
import type { HudSnapshot } from '../../game/types';

export function ArcadeTutorialOverlay({
  mode,
  onDismiss,
}: {
  mode: 'ecuavoley' | 'coches';
  onDismiss?: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
      <div className="w-full max-w-md rounded-2xl border-2 border-amber-400/70 bg-slate-900 p-4 sm:p-5 shadow-2xl">
        <div className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
          Tutorial del Minijuego
        </div>
        <h3 className="font-headline uppercase text-2xl text-white mt-0.5">
          {mode === 'ecuavoley' ? 'Ecuavóley 3D · 3 vs 3 Oficial' : 'Coches de Madera · Calles de Quito'}
        </h3>
        {mode === 'ecuavoley' ? (
          <ul className="mt-3 space-y-1.5 text-xs text-slate-200 leading-snug">
            <li>• <strong>Equipo 3 vs 3:</strong> tú eres el Colocador; tu Servidor y Volador IA también reciben, te alzan y rematan.</li>
            <li>• <strong>Botón ALZAR (azul):</strong> da una asistencia alta a tu compañero para que ataque.</li>
            <li>• <strong>Botón COLOCAR (verde) / GANCHO (dorado):</strong> cruza la bola sobre la red alta (2,85 m).</li>
            <li>• <strong>Reglas oficiales:</strong> máximo <strong>3 toques</strong> por lado, bola fuera es falta, solo quien saca anota <strong>PUNTO</strong> (si gana el receptor es <strong>¡CAMBIO!</strong>). Gana quien llegue a <strong>12 puntos</strong>.</li>
          </ul>
        ) : (
          <ul className="mt-3 space-y-1.5 text-xs text-slate-200 leading-snug">
            <li>• <strong>Circuito urbano real:</strong> recorre las calles en S y L de Quito sin chocar contra las casas coloniales.</li>
            <li>• <strong>Botón TURBO (dorado):</strong> aceleración en rectas · <strong>FRENO (azul):</strong> derrapa en curvas cerradas.</li>
            <li>• <strong>Botón EMPUJE (rojo):</strong> choca lateralmente a los rivales; ellos también cometen errores y chocan entre sí o contra casas.</li>
            <li>• <strong>Meta:</strong> cruza los aros en orden por <strong>2 vueltas</strong> y sube al podio.</li>
          </ul>
        )}
        <button
          type="button"
          onClick={onDismiss}
          className="mt-4 w-full game-btn game-btn-gold text-sm py-2.5 font-black uppercase tracking-wider"
        >
          ¡Entendido · Empezar!
        </button>
      </div>
    </div>
  );
}

export function RacePillsOverlay({
  hud,
  onCancelSoapboxRace,
  onCancelStreetRace,
}: {
  hud: HudSnapshot;
  onCancelSoapboxRace?: () => void;
  onCancelStreetRace?: () => void;
}) {
  return (
    <>
      {hud.soapboxRace && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-20 pointer-events-auto floating-glass px-4 py-1.5 rounded-full border-rose-400/70 bg-rose-950/80 flex items-center gap-3 text-xs font-bold text-white shadow-xl">
          <Flame className="w-3.5 h-3.5 text-amber-300" />
          <span className="text-amber-300 font-black">
            {hud.soapboxRace.position}.º / {hud.soapboxRace.totalRacers}
          </span>
          <span className="font-mono-num">
            CP {hud.soapboxRace.checkpointIdx + 1}/{hud.soapboxRace.totalCheckpoints}
          </span>
          <span className="font-mono-num text-cyan-300">{hud.soapboxRace.elapsedSec.toFixed(1)}s</span>
          {onCancelSoapboxRace && (
            <button
              type="button"
              onClick={onCancelSoapboxRace}
              className="w-5 h-5 rounded-full bg-white/15 hover:bg-red-500/60 flex items-center justify-center"
              aria-label="Cancelar bajada"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      )}

      {hud.activeRace && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-20 pointer-events-auto floating-glass px-4 py-1.5 rounded-full border-amber-400/60 flex items-center gap-3 text-xs font-bold text-white shadow-xl">
          <Flag className="w-3.5 h-3.5 text-amber-300" />
          <span className="text-amber-300">{hud.activeRace.raceName}</span>
          <span className="font-mono-num">
            CP {hud.activeRace.checkpointIdx + 1}/{hud.activeRace.totalCheckpoints}
          </span>
          <span className="font-mono-num text-cyan-300">{hud.activeRace.elapsedSec.toFixed(1)}s</span>
          {onCancelStreetRace && (
            <button
              type="button"
              onClick={onCancelStreetRace}
              className="w-5 h-5 rounded-full bg-white/15 hover:bg-red-500/60 flex items-center justify-center"
              aria-label="Cancelar carrera"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      )}
    </>
  );
}

export function LoreCardModal({
  card,
  containerRef,
  onClose,
}: {
  card: { title: string; subtitle: string; fact: string };
  containerRef: RefObject<HTMLDivElement | null>;
  onClose: () => void;
}) {
  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-label={card.title}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-slate-950/95 border border-amber-400/50 p-4 text-white shadow-2xl space-y-2.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-amber-300 flex items-center gap-1">
              <BookOpen className="w-3.5 h-3.5" />
              <span>{card.subtitle}</span>
            </div>
            <h3 className="text-base font-black text-white mt-0.5">{card.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full bg-white/10 hover:bg-white/20"
            aria-label="Cerrar dato histórico"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs leading-relaxed text-slate-200">{card.fact}</p>
        <button
          type="button"
          onClick={onClose}
          className="w-full py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black"
        >
          Entendido
        </button>
      </div>
    </div>
  );
}
