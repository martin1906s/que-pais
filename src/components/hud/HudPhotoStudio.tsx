import { Camera, ChevronLeft, ChevronRight, Download, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { RefObject } from 'react';
import type { HudSnapshot, PostcardPose } from '../../game/types';
import { getPhotoFilterCss, type PhotoFilterId } from './hudHelpers';

interface HudPostcardModeProps {
  hud: HudSnapshot;
  containerRef: RefObject<HTMLDivElement | null>;
  onSetPostcardPose?: (pose: PostcardPose | null) => void;
  onCapturePhotoPro?: (filterCss: string) => void;
  onPhotoTaken?: () => void;
  onClose: () => void;
}

export function HudPostcardMode({
  hud,
  containerRef,
  onSetPostcardPose,
  onCapturePhotoPro,
  onPhotoTaken,
  onClose,
}: HudPostcardModeProps) {
  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 pointer-events-auto flex flex-col justify-between p-4 sm:p-6"
      onClick={onClose}
      aria-label="Salir de modo postal"
    >
      <div className="pointer-events-none fixed inset-3 sm:inset-5 border-[6px] border-[#fef3c7] rounded-xl shadow-[0_0_0_2px_rgba(15,23,42,0.85),inset_0_0_24px_rgba(0,0,0,0.45)]" />
      <div className="relative z-10 flex items-start justify-between px-3 pt-2">
        <div className="bg-[#fef3c7] text-slate-950 px-3 py-1.5 rounded border-2 border-slate-900 shadow -rotate-1">
          <div className="text-[10px] font-bold uppercase tracking-widest text-rose-700">
            Postal del Ecuador · {hud.yearLabel}
          </div>
          <div className="font-headline uppercase text-lg leading-tight">{hud.locationLabel}</div>
        </div>
        <div className="w-12 h-14 rounded bg-[#fef3c7] border-2 border-dashed border-slate-900 flex flex-col items-center justify-center shadow rotate-2">
          <div className="w-8 h-1.5 bg-yellow-400" />
          <div className="w-8 h-1 bg-blue-700" />
          <div className="w-8 h-1 bg-red-600" />
          <span className="text-[8px] font-black text-slate-900 mt-1">ECU</span>
        </div>
      </div>

      <div
        className="relative z-10 self-center mb-3 flex items-center gap-1.5 bg-slate-950/80 backdrop-blur px-2.5 py-1.5 rounded-full border border-amber-400/50"
        onClick={(e) => e.stopPropagation()}
      >
        {(
          [
            ['saludo', 'Saludo'],
            ['guitarra', 'Guitarra'],
            ['gol', '¡Gol!'],
            ['baile', 'Baile'],
          ] as Array<[PostcardPose, string]>
        ).map(([pose, label]) => (
          <button
            key={pose}
            type="button"
            onClick={() => onSetPostcardPose?.(hud.postcardPose === pose ? null : pose)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition ${
              hud.postcardPose === pose
                ? 'bg-amber-400 text-slate-950'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            onCapturePhotoPro?.('none');
            onPhotoTaken?.();
          }}
          className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center gap-1 ml-1"
        >
          <Camera className="w-3.5 h-3.5" />
          <span>Capturar</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-600 text-white ml-1"
        >
          Salir
        </button>
      </div>
    </div>
  );
}

interface HudPhotoProBarProps {
  containerRef: RefObject<HTMLDivElement | null>;
  photoFilter: PhotoFilterId;
  onSelectFilter: (f: PhotoFilterId) => void;
  onAdjustPhotoCam?: (dYaw: number, dPitch: number, dDist: number) => void;
  onCapturePhotoPro?: (filterCss: string) => void;
  onPhotoTaken?: () => void;
  onTogglePhotoPro?: () => void;
}

export function HudPhotoProBar({
  containerRef,
  photoFilter,
  onSelectFilter,
  onAdjustPhotoCam,
  onCapturePhotoPro,
  onPhotoTaken,
  onTogglePhotoPro,
}: HudPhotoProBarProps) {
  const filterCss = getPhotoFilterCss(photoFilter);

  return (
    <div ref={containerRef} className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-end items-center pb-5 px-3">
      {photoFilter !== 'none' && (
        <div className="fixed inset-0 pointer-events-none" style={{ backdropFilter: filterCss }} />
      )}
      <div className="relative z-10 pointer-events-auto floating-glass px-3 py-2 rounded-2xl border-white/25 flex flex-wrap items-center justify-center gap-2 text-xs text-white shadow-2xl">
        <button
          type="button"
          onClick={() => onAdjustPhotoCam?.(-0.35, 0, 0)}
          className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 flex items-center gap-1"
          aria-label="Girar cámara izquierda"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onAdjustPhotoCam?.(0.35, 0, 0)}
          className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 flex items-center gap-1"
          aria-label="Girar cámara derecha"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onAdjustPhotoCam?.(0, 0, -1.5)}
          className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20"
          aria-label="Acercar"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onAdjustPhotoCam?.(0, 0, 1.5)}
          className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20"
          aria-label="Alejar"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        {(['none', 'andino', 'neon', 'retro'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => onSelectFilter(f)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase ${
              photoFilter === f ? 'bg-sky-500 text-slate-950' : 'bg-white/10 text-white/80 hover:bg-white/20'
            }`}
          >
            {f === 'none' ? 'Natural' : f === 'andino' ? 'Andino' : f === 'neon' ? 'Neón' : '90s'}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            onCapturePhotoPro?.(filterCss);
            onPhotoTaken?.();
          }}
          className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black flex items-center gap-1"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Guardar PNG</span>
        </button>
        <button
          type="button"
          onClick={() => onTogglePhotoPro?.()}
          className="px-2.5 py-1 rounded-lg bg-red-500/80 hover:bg-red-500 text-white font-bold flex items-center gap-1"
        >
          <X className="w-3.5 h-3.5" />
          <span>Salir</span>
        </button>
      </div>
    </div>
  );
}
