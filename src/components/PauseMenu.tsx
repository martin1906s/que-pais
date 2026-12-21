import {
  BookOpen,
  Camera,
  Eye,
  HelpCircle,
  Home,
  Map as MapIcon,
  MapPin,
  Orbit,
  Music,
  Play,
  RotateCcw,
  Settings,
  ShoppingBag,
  SkipForward,
  Square,
  Video,
  Volume2,
  VolumeX,
  type LucideIcon,
} from 'lucide-react';
import { ERAS } from '../game/eras';
import { PORTRAIT_ASSETS } from '../game/portraits';
import { DIFFICULTY_CONFIGS } from '../game/skinsAndShop';
import type { CameraMode, DifficultyId, RunStats } from '../game/types';
import { useEffect, useRef, useState } from 'react';
import { historicalAudio, type AudioPlaybackState } from '../game/historicalAudio';
import { uiTick, useOverlay } from './ui';

interface PauseMenuProps {
  eraIndex: number;
  stats: RunStats;
  difficulty: DifficultyId;
  muted: boolean;
  cameraMode: CameraMode;
  onResume: () => void;
  onRestart: () => void;
  onOpenEpisodes: () => void;
  onOpenShop: () => void;
  onOpenSummary: (eraId: string) => void;
  onReturnTitle: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onPhotoMode: () => void;
}

const CAMERA_LABELS: Record<CameraMode, { icon: LucideIcon; label: string; spoken: string }> = {
  third: { icon: Video, label: '3ª persona', spoken: 'tercera persona' },
  first: { icon: Eye, label: '1ª persona', spoken: 'primera persona' },
  free: { icon: Orbit, label: 'Libre 360°', spoken: 'libre 360 grados' },
};

interface ToolProps {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  active?: boolean;
  ariaLabel?: string;
}

function Tool({ icon: Icon, label, onClick, active, ariaLabel }: ToolProps) {
  return (
    <button
      type="button"
      onClick={() => {
        uiTick();
        onClick();
      }}
      className={`pause-tool ${active ? 'is-on' : ''}`}
      aria-label={ariaLabel ?? label}
      aria-pressed={active}
    >
      <Icon className="w-5 h-5" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

/**
 * Pausa como «parada en el camino»: a la izquierda la ficha del capítulo
 * (retrato, lugar, cómo vas y la dificultad), a la derecha lo que puedes hacer.
 * Pensada para el celular en horizontal (≈360 px de alto) sin desplazarse.
 */
export function PauseMenu({
  eraIndex,
  stats,
  difficulty,
  muted,
  cameraMode,
  onResume,
  onRestart,
  onOpenEpisodes,
  onOpenShop,
  onOpenSummary,
  onReturnTitle,
  onOpenSettings,
  onOpenHelp,
  onToggleMute,
  onToggleCamera,
  onPhotoMode,
}: PauseMenuProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  useOverlay(true, onResume, rootRef);
  const [audio, setAudio] = useState<AudioPlaybackState>(() => historicalAudio.getState());
  useEffect(() => historicalAudio.subscribe(setAudio), []);
  const era = ERAS[eraIndex] || ERAS[0];
  const portrait = PORTRAIT_ASSETS[era.leaderPortrait];
  const diff = DIFFICULTY_CONFIGS[difficulty];
  const integrity = Math.max(0, Math.min(100, Math.round(stats.integridad)));
  const integrityHex = integrity >= 65 ? '#1f9d55' : integrity <= 35 ? 'var(--ec-red)' : '#d97706';

  return (
    <div
      ref={rootRef}
      className="pause-backdrop fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 safe-hud overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Juego en pausa"
      data-testid="status-modal"
    >
      <div className="pause-board w-full max-w-3xl my-auto grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] gap-3 sm:gap-4">
        {/* Ficha del capítulo */}
        <section className="pause-card" aria-label="Capítulo actual">
          <div className="tricolor h-1.5 rounded-t-[8px]" aria-hidden="true" />
          <div className="p-3 sm:p-4">
            <div className="flex items-start gap-3">
              <div className="pause-portrait shrink-0" style={{ backgroundColor: portrait?.frameBg }}>
                {portrait ? (
                  <img src={portrait.src} alt="" className="w-full h-full object-cover" draggable={false} />
                ) : (
                  <MapIcon className="w-8 h-8 m-auto text-[var(--ink)]/50" aria-hidden="true" />
                )}
                <span className="pause-year font-mono-num">{era.yearLabel}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="pause-kicker">En pausa</p>
                <h2 className="font-headline uppercase text-[22px] sm:text-[26px] leading-[1.15] pt-0.5 line-clamp-2">
                  {era.title}
                </h2>
                <p className="mt-1 flex items-start gap-1 text-[12px] leading-snug text-[var(--ink)]/70">
                  <MapPin className="w-3.5 h-3.5 mt-px shrink-0" aria-hidden="true" />
                  <span className="line-clamp-2">{era.locationLabel}</span>
                </p>
              </div>
            </div>

            <dl className="pause-stats mt-3">
              <div>
                <dt>Puntaje</dt>
                <dd className="font-mono-num">{Math.round(stats.score)}</dd>
              </div>
              <div>
                <dt>Integridad</dt>
                <dd className="font-mono-num" style={{ color: integrityHex }}>{integrity}%</dd>
                <span className="pause-meter" aria-hidden="true">
                  <span style={{ width: `${integrity}%`, background: integrityHex }} />
                </span>
              </div>
              <div>
                <dt>Pueblo</dt>
                <dd className="font-mono-num">{Math.round(stats.popularidad)}</dd>
              </div>
            </dl>

            {stats.activeConsequenceLabel && (
              <p className="mt-2 text-[12px] leading-snug font-semibold border-l-4 border-[var(--ec-red)] pl-2 text-[var(--ink)]/80">
                {stats.activeConsequenceLabel}
              </p>
            )}

            <button
              type="button"
              onClick={() => {
                uiTick();
                onOpenSettings();
              }}
              className="pause-difficulty mt-3"
              aria-label={`Dificultad ${diff.label}. Cambiar en Ajustes`}
            >
              <span className="text-[12px] font-bold uppercase tracking-widest text-[var(--ink)]/60">Dificultad</span>
              <span className="pause-diff-badge" style={{ backgroundColor: diff.badgeColor }}>
                {diff.label}
              </span>
              <span className="ml-auto inline-flex items-center gap-1 text-[12px] font-bold text-[var(--ec-blue)]">
                <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                Cambiar
              </span>
            </button>

            {/* Música ecuatoriana: qué suena, reproducir/detener y siguiente */}
            <div className="pause-music mt-2" role="group" aria-label="Música">
              <Music className="w-4 h-4 shrink-0 text-[var(--ec-yellow)]" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-[13px] font-bold">{audio.currentTrackTitle}</span>
              <button
                type="button"
                onClick={() => {
                  uiTick();
                  historicalAudio.toggleAnthem();
                }}
                className="pause-music-btn"
                aria-label={audio.anthemPlaying ? 'Detener música' : 'Reproducir música'}
              >
                {audio.anthemPlaying ? (
                  <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  uiTick();
                  historicalAudio.nextTrack();
                }}
                className="pause-music-btn"
                aria-label="Siguiente canción ecuatoriana"
              >
                <SkipForward className="w-4 h-4 fill-current" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {/* Acciones */}
        <section className="flex flex-col gap-2.5" aria-label="Opciones">
          <button
            type="button"
            onClick={onResume}
            className="poster-btn poster-btn-yellow w-full min-h-14 text-[24px] pause-resume"
            autoFocus
          >
            <Play className="w-6 h-6 fill-current" aria-hidden="true" />
            Seguir jugando
          </button>

          <div className="grid grid-cols-3 gap-2">
            <Tool icon={BookOpen} label="Resumen" onClick={() => onOpenSummary(era.id)} />
            <Tool icon={HelpCircle} label="Cómo jugar" onClick={onOpenHelp} />
            <Tool icon={Settings} label="Ajustes" onClick={onOpenSettings} />
            <Tool
              icon={CAMERA_LABELS[cameraMode].icon}
              label={CAMERA_LABELS[cameraMode].label}
              ariaLabel={`Cámara: ${CAMERA_LABELS[cameraMode].spoken}. Cambiar`}
              onClick={onToggleCamera}
              active={cameraMode !== 'third'}
            />
            <Tool icon={Camera} label="Foto" ariaLabel="Modo foto" onClick={onPhotoMode} />
            <Tool
              icon={muted ? VolumeX : Volume2}
              label={muted ? 'Sin sonido' : 'Sonido'}
              ariaLabel={muted ? 'Activar sonido' : 'Silenciar'}
              onClick={onToggleMute}
              active={muted}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={onOpenEpisodes} className="poster-btn poster-btn-dark min-h-11 text-[16px]">
              <MapIcon className="w-4 h-4" aria-hidden="true" />
              Capítulos
            </button>
            <button type="button" onClick={onOpenShop} className="poster-btn poster-btn-dark min-h-11 text-[16px]">
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              Bazar
            </button>
            <button type="button" onClick={onRestart} className="poster-btn poster-btn-dark min-h-11 text-[16px]">
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Reiniciar
            </button>
            <button type="button" onClick={onReturnTitle} className="poster-btn poster-btn-red min-h-11 text-[16px]">
              <Home className="w-4 h-4" aria-hidden="true" />
              Salir
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
