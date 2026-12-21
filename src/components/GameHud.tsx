import { BookOpen, Camera, Clock, Eye, FastForward, Heart, HelpCircle, MessageCircle, Music, Orbit, Pause, Share2, Smile, Swords, Target, Video, Volume2, VolumeX, Zap } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { historicalAudio, type AudioPlaybackState } from '../game/historicalAudio';
import { isTouchDevice } from '../game/native';
import { computeAdjustedActionCost } from '../game/rules';
import { getPlayerUpgradeModifiers } from '../game/skinsAndShop';
import type { HudSnapshot, PostcardPose, QuickEmoteId, ShopUpgradeId } from '../game/types';
import { TouchControls } from './TouchControls';

interface GameHudProps {
  hud: HudSnapshot;
  showMinimap: boolean;
  showTutorial: boolean;
  onDismissTutorial: () => void;
  onExitFreeRoam: () => void;
  onToggleFreeRoamVehicle?: () => void;
  unlockedUpgrades: ShopUpgradeId[];
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenSummary: () => void;
  onOpenHelp: () => void;
  onInteract: () => void;
  onInteractHeld: (held: boolean) => void;
  onJoystick: (x: number, y: number) => void;
  onJump: () => void;
  onDash: () => void;
  onTapTiming: () => void;
  onUltimate: () => void;
  onSkipCutscene: () => void;
  onToggleCamera: () => void;
  onRotateCamera: (dx: number, dy: number) => void;
  onSetPostcardPose?: (pose: PostcardPose | null) => void;
  onQuickEmote?: (emote: QuickEmoteId) => void;
  onProtestAction: (slot: 1 | 2 | 3) => void;
  onEcuavoleyAssist?: () => void;
  onEcuavoleyAttack?: (isSpike: boolean) => void;
  onKartAction?: (kind: 'turbo' | 'brake' | 'shove') => void;
  arcadeTutorialMode?: 'ecuavoley' | 'coches' | null;
  onDismissArcadeTutorial?: () => void;
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5 drop-shadow" aria-hidden="true">
      <path
        d="M12 21 4.2 13.8C2.1 11.7 2.1 8.2 4.3 6.1c2-2 5.3-1.8 7.2.4l.5.6.5-.6c1.9-2.2 5.2-2.4 7.2-.4 2.2 2.1 2.2 5.6.1 7.7L12 21z"
        fill={filled ? '#ef4444' : 'rgba(15,23,42,0.55)'}
        stroke="#0f172a"
        strokeWidth="2"
      />
    </svg>
  );
}

function getLiveMissionHint(hud: HudSnapshot): string {
  if (hud.isFreeRoam) return 'Turismo Libre · Explora el lugar o toma fotos';
  if (hud.isEndless) return 'Sobrevive oleadas · Usa VOZ, PIQUE y tu ULTI';

  const done = hud.objectivesTotal > 0 && hud.objectivesCollected >= hud.objectivesTotal;
  const count = hud.objectivesTotal > 0 ? ` (${hud.objectivesCollected}/${hud.objectivesTotal})` : '';

  switch (hud.missionMode) {
    case 'partido_gol_2001':
      if (hud.soccerScoreText?.includes('1 - 1')) return '¡GOL HISTÓRICO! Disfruta la celebración';
      return hud.nearBall
        ? '¡Balón pegado! Apunta al arco y toca PATEAR'
        : 'Corre hacia el balón y llévalo al arco rival';
    case 'marcha_olimpica':
      return 'Cruza los arcos en orden · Esquiva conos · Toca RITMO';
    case 'ciclismo_cumbre':
      return 'Sigue los arcos · Esquiva charcos · Usa turbos rosa';
    case 'defender_zona':
      return hud.zoneProgress >= 1
        ? '¡Zona asegurada! Habla con el líder (diamante dorado)'
        : `Quédate dentro del círculo y repele guardias (${Math.round(hud.zoneProgress * 100)}%)`;
    case 'escolta_pueblo':
      return done
        ? '¡Marcha completada! Habla con el líder'
        : `Acércate a los ciudadanos y toca USAR${count}`;
    case 'sabotaje_corrupcion':
      return done
        ? '¡Misión lista! Habla con el líder'
        : `Desmantela los puntos corruptos con VOZ / USAR${count}`;
    case 'sigilo_archivo':
      return done
        ? '¡Archivos listos! Habla con el líder'
        : `Evita los conos rojos · Recoge archivos${count}`;
    case 'tertulia_vasija_1950': {
      if (done) return '¡Estreno en la madrugada! Habla con Oswaldo Guayasamín';
      const stepLabels = [
        '1/6 · Acércate al caballete «El Origen» y toca USAR',
        '2/6 · Ve a la biblioteca (Jorge Carrera Andrade) y escribe la Estrofa I',
        '3/6 · Mesa bohemia (Hugo Alemán) · Inspira la Estrofa II',
        '4/6 · Rincón del barro (Jaime Valencia) · Inspira la Estrofa III',
        '5/6 · Ventanal a la Basílica (Jorge E. Adoum) · Inspira la Estrofa IV',
        '6/6 · Frente a la Vasija · Marca el ritmo del Danzante con guitarra',
      ];
      return stepLabels[Math.min(hud.objectivesCollected, stepLabels.length - 1)];
    }
    case 'diablada_ritmo':
      return done
        ? '¡Comparsas encendidas! Habla con el Maestro Caretero'
        : `Esquiva a los diablos y marca el ritmo en los altares${count}`;
    case 'ecuavoley_arcade':
      return hud.arcadeScoreText
        ? `${hud.arcadeScoreText} · Ve al aro y toca USAR o SALTAR`
        : 'Muévete al aro de caída y toca USAR para colocar la bola';
    case 'coches_madera':
      return 'Pisa las rampas doradas de turbo y llega en el podio (Top 3)';
    case 'transmision_ritmo':
      return done
        ? '¡Reto superado! Habla con el líder'
        : `Ve a cada punto y toca justo en la zona verde${count}`;
    case 'escape_ciudad':
      return 'Pisa los turbos y llega al portal antes de que acabe el tiempo';
    case 'oleada_resistencia':
    case 'infinito_plaza':
      return hud.waveInfo
        ? `Aturde enemigos con VOZ · Salta la onda roja (Oleada ${hud.waveInfo.current}/${hud.waveInfo.total})`
        : 'Aturde a los enemigos con VOZ y salta la onda roja';
    case 'relevo_mensajero':
      return done
        ? '¡Relevo completo! Habla con el líder'
        : `Atraviesa los aros luminosos siguiendo la flecha${count}`;
    case 'encender_protesta':
      return done
        ? '¡Listo! Habla con el líder (diamante dorado)'
        : `Acércate y mantén pulsado USAR en cada punto${count}`;
    case 'marcha_recoleccion':
    default:
      return done
        ? '¡Objetivo listo! Habla con el líder (diamante dorado)'
        : `Sigue la flecha amarilla y recoge objetivos${count}`;
  }
}

export function GameHud({
  hud,
  showMinimap,
  showTutorial,
  onDismissTutorial,
  onExitFreeRoam,
  onToggleFreeRoamVehicle,
  unlockedUpgrades,
  muted,
  onToggleMute,
  onPause,
  onOpenSummary,
  onOpenHelp,
  onInteract,
  onInteractHeld,
  onJoystick,
  onJump,
  onDash,
  onTapTiming,
  onUltimate,
  onSkipCutscene,
  onToggleCamera,
  onRotateCamera,
  onSetPostcardPose,
  onQuickEmote,
  onProtestAction,
  onEcuavoleyAssist,
  onEcuavoleyAttack,
  onKartAction,
  arcadeTutorialMode,
  onDismissArcadeTutorial,
}: GameHudProps) {
  const showTouch = useMemo(() => isTouchDevice(), []);
  const lookPointerRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const [photoMode, setPhotoMode] = useState(false);
  const [introToastEra, setIntroToastEra] = useState<number | null>(null);
  const [audioState, setAudioState] = useState<AudioPlaybackState>(() => historicalAudio.getState());
  const [radioToast, setRadioToast] = useState<string | null>(null);
  const emoteIdxRef = useRef(0);

  useEffect(() => historicalAudio.subscribe(setAudioState), []);

  const handleCycleRadio = () => {
    if (!audioState.anthemPlaying) {
      historicalAudio.toggleAnthem();
    } else {
      historicalAudio.nextTrack();
    }
    const nextTitle = historicalAudio.getState().currentTrackTitle;
    setRadioToast(`♪ ${nextTitle}`);
    window.setTimeout(() => setRadioToast((prev) => (prev === `♪ ${nextTitle}` ? null : prev)), 2600);
  };

  const handleTapEmote = () => {
    const order: QuickEmoteId[] = ['saludo', 'baile', 'bandera'];
    const emote = order[emoteIdxRef.current % order.length];
    emoteIdxRef.current += 1;
    onQuickEmote?.(emote);
  };

  useEffect(() => {
    if (hud.cutscene || hud.isFreeRoam) return;
    setIntroToastEra(hud.eraIndex);
    const t = window.setTimeout(() => setIntroToastEra(null), 3800);
    return () => window.clearTimeout(t);
  }, [hud.eraIndex, hud.isFreeRoam, Boolean(hud.cutscene)]);

  const liveHint = useMemo(() => getLiveMissionHint(hud), [hud]);

  if (photoMode) {
    return (
      <div
        className="fixed inset-0 z-50 pointer-events-auto flex flex-col justify-between p-4 sm:p-6"
        onClick={() => setPhotoMode(false)}
        aria-label="Salir de modo postal"
      >
        {/* B4 — Marco Postal del Ecuador */}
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

        {/* Selector de poses ecuatorianas (no cierra el modo postal al tocar) */}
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
            onClick={() => setPhotoMode(false)}
            className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-600 text-white ml-1"
          >
            Salir
          </button>
        </div>
      </div>
    );
  }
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

  const integrityColor =
    hud.integridad >= 65 ? '#10b981' : hud.integridad <= 35 ? '#ef4444' : '#f59e0b';

  if (hud.cutscene) {
    const cs = hud.cutscene;
    return (
      <div className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between safe-hud">
        {/* Top Skip Pill */}
        <div className="flex justify-end pointer-events-auto">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onSkipCutscene();
            }}
            className="game-btn game-btn-dark text-xs px-4 py-1.5"
          >
            <span>Saltar</span>
            <FastForward className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* TikTok Parody Right Icons */}
        {cs.kind === 'tiktok' && (
          <div className="absolute right-4 bottom-20 flex flex-col items-center gap-4 text-white hud-shadow">
            <div className="flex flex-col items-center">
              <Heart className="w-7 h-7 text-rose-500 fill-rose-500 animate-bounce" />
              <span className="text-[10px] font-bold">142K</span>
            </div>
            <div className="flex flex-col items-center">
              <MessageCircle className="w-7 h-7" />
              <span className="text-[10px] font-bold">8.4K</span>
            </div>
            <div className="flex flex-col items-center">
              <Share2 className="w-7 h-7" />
              <span className="text-[10px] font-bold">21K</span>
            </div>
          </div>
        )}

        {/* Bottom Caption (cinematic bars for story_pan / memorial / gol_2001) */}
        <div
          className={`max-w-2xl ${
            cs.kind === 'gol_2001' || cs.kind === 'memorial' || cs.kind === 'story_pan'
              ? 'mx-auto text-center mb-4'
              : 'mb-2 pr-16'
          } hud-shadow`}
        >
          {cs.kind === 'memorial' && (
            <div className="text-[10px] font-bold uppercase tracking-[0.28em] text-purple-200/80 mb-1.5">
              Memoria Cívica
            </div>
          )}
          {cs.handle && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-600/90 text-white text-[11px] font-black mb-1">
              <span>●</span>
              <span>{cs.handle}</span>
            </div>
          )}
          <div
            className={`font-game font-black ${
              cs.kind === 'gol_2001'
                ? 'text-2xl sm:text-4xl text-amber-300'
                : cs.kind === 'memorial'
                  ? 'text-lg sm:text-2xl text-slate-100 font-semibold italic'
                  : 'text-base sm:text-xl text-white'
            }`}
          >
            {cs.caption}
          </div>
          {cs.subtext && (
            <div
              className={`text-xs sm:text-sm font-semibold text-slate-200 mt-1 flex items-center gap-1.5 ${
                cs.kind === 'tiktok' ? 'justify-start' : 'justify-center'
              }`}
            >
              {cs.kind === 'tiktok' && <Music className="w-3.5 h-3.5 text-amber-300" />}
              <span>{cs.subtext}</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between safe-hud">
      {/* Low HP / Blackout / Stealth edge vignette */}
      {(hud.hp <= 2 || hud.blackoutDark || hud.stealthAlertRatio > 0.35) && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-150"
          style={{
            boxShadow:
              hud.hp <= 2 || hud.stealthAlertRatio > 0.7
                ? 'inset 0 0 85px rgba(220, 38, 38, 0.5)'
                : hud.stealthAlertRatio > 0.35
                  ? 'inset 0 0 75px rgba(250, 204, 21, 0.32)'
                  : 'inset 0 0 100px rgba(8, 12, 24, 0.68)',
          }}
        />
      )}

      {/* Touch/mouse swipe-to-look layer for First-Person AND 360° Free Orbit camera */}
      {(hud.cameraMode === 'first' || hud.cameraMode === 'free') && (
        <div
          className="fixed inset-y-0 right-0 left-[32%] z-0 pointer-events-auto touch-none"
          onPointerDown={(e) => {
            if (lookPointerRef.current) return;
            lookPointerRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (lookPointerRef.current?.id !== e.pointerId) return;
            const dx = e.clientX - lookPointerRef.current.x;
            const dy = e.clientY - lookPointerRef.current.y;
            lookPointerRef.current.x = e.clientX;
            lookPointerRef.current.y = e.clientY;
            onRotateCamera(dx, dy);
          }}
          onPointerUp={(e) => {
            if (lookPointerRef.current?.id === e.pointerId) lookPointerRef.current = null;
          }}
          onPointerCancel={() => {
            lookPointerRef.current = null;
          }}
        />
      )}

      {/* TOP FLOATING STRIP (zero bulky cards!) */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        {/* Top-Left: Hearts + thin integrity hairline + wallet/score */}
        <div className="flex flex-col gap-1 hud-shadow">
          <div className="flex items-center gap-0.5">
            {Array.from({ length: hud.maxHp }).map((_, i) => (
              <HeartIcon key={i} filled={i < hud.hp} />
            ))}
          </div>
          <div className="w-28 sm:w-36 h-1.5 bg-slate-950/70 rounded-full overflow-hidden">
            <div
              className="h-full transition-transform duration-150 origin-left"
              style={{
                backgroundColor: integrityColor,
                transform: `scaleX(${Math.max(0.03, hud.integridad / 100)})`,
              }}
            />
          </div>
          {!hud.isMemorial && (
            <>
              <div className="w-28 sm:w-36 h-1 bg-slate-950/70 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400 origin-left"
                  style={{ transform: `scaleX(${Math.max(0.02, hud.ultimateRatio)})` }}
                />
              </div>
              <div className="flex items-center gap-2 text-[11px] sm:text-xs font-mono-num font-bold text-slate-100">
              <span className="text-emerald-300" data-testid="hud-wallet">
                ${hud.walletPlatica}
              </span>
              <span className="text-amber-300">{hud.score}</span>
              {hud.alliesCount > 0 && (
                <span className="text-sky-300">+{hud.alliesCount}</span>
              )}
            </div>
            </>
          )}
          {/* Compact Circular Floating Minimap */}
          {showMinimap && hud.minimap && (
            <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-slate-950/75 border border-white/25 overflow-hidden mt-1">
              {hud.minimap.enemies.map((en, i) => {
                const dx = ((en.x - hud.minimap!.px) / 24) * 28;
                const dz = ((en.z - hud.minimap!.pz) / 24) * 28;
                return (
                  <span
                    key={i}
                    className="absolute w-1.5 h-1.5 rounded-full bg-red-500 -translate-x-1/2 -translate-y-1/2"
                    style={{ left: `${50 + Math.max(-44, Math.min(44, dx))}%`, top: `${50 + Math.max(-44, Math.min(44, dz))}%` }}
                  />
                );
              })}
              {hud.minimap.target && (
                <span
                  className="absolute w-2 h-2 rounded-full bg-amber-400 -translate-x-1/2 -translate-y-1/2 shadow"
                  style={{
                    left: `${50 + Math.max(-42, Math.min(42, ((hud.minimap.target.x - hud.minimap.px) / 24) * 28))}%`,
                    top: `${50 + Math.max(-42, Math.min(42, ((hud.minimap.target.z - hud.minimap.pz) / 24) * 28))}%`,
                  }}
                />
              )}
              <span className="absolute left-1/2 top-1/2 w-2 h-2 rounded-full bg-emerald-400 border border-white -translate-x-1/2 -translate-y-1/2" />
            </div>
          )}
        </div>

        {/* Top-Center: Dynamic Floating Objective / Timer / Wave / Event / Combo / Minigame */}
        <div className="flex flex-col items-center gap-1.5 max-w-[54vw]">
          <div className="floating-glass px-3 py-1 rounded-full flex items-center gap-1.5 border-amber-400/45 shadow-md max-w-full">
            <Target className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="text-[11px] sm:text-xs font-extrabold text-white truncate">
              {liveHint}
            </span>
          </div>

          {introToastEra === hud.eraIndex && hud.missionSummary && (
            <button
              type="button"
              onClick={() => setIntroToastEra(null)}
              className="pointer-events-auto floating-glass px-3.5 py-1.5 rounded-xl border-amber-400/60 bg-slate-950/85 text-center shadow-xl max-w-md"
            >
              <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                {hud.eraTitle} · {hud.missionModeLabel}
              </div>
              <div className="text-[11px] text-slate-100 leading-snug mt-0.5">
                {hud.missionSummary}
              </div>
            </button>
          )}

          <div className="flex items-center gap-1.5 flex-wrap justify-center">
            {hud.isFreeRoam && (
              <>
                <button
                  type="button"
                  onClick={onToggleFreeRoamVehicle}
                  className="pointer-events-auto floating-glass px-3 py-1 rounded-full text-[11px] font-black text-amber-300 border-amber-400/60"
                >
                  {hud.freeRoamVehicle === 'bike'
                    ? '🚲 Bici (Cambiar)'
                    : hud.freeRoamVehicle === 'kart'
                      ? '🏎️ Coche (Cambiar)'
                      : '🚶 A pie · Subir a Bici/Coche'}
                </button>
                <button
                  type="button"
                  onClick={onExitFreeRoam}
                  className="pointer-events-auto floating-glass px-3 py-1 rounded-full text-[11px] font-black text-sky-300 border-sky-400/60"
                >
                  Turismo Libre · Salir
                </button>
              </>
            )}
            {hud.raceProgress !== null && (
              <div className="floating-glass px-3 py-1 rounded-full flex items-center gap-2">
                <span className="text-[10px] font-black text-amber-300 tracking-wide whitespace-nowrap">
                  {hud.raceLabel ?? 'META'}
                </span>
                <div className="w-20 sm:w-32 h-2 bg-slate-900 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 origin-left"
                    style={{ transform: `scaleX(${Math.max(0.03, hud.raceProgress)})` }}
                  />
                </div>
                <span className="font-mono-num text-[11px] font-bold text-white">
                  {Math.round(hud.raceProgress * 100)}%
                </span>
              </div>
            )}
            {hud.soccerScoreText && (
              <div className="floating-glass px-4 py-1 rounded-full font-mono-num text-sm sm:text-base font-black text-amber-300 border-amber-400/70">
                {hud.soccerScoreText}
              </div>
            )}
            {hud.missionTimerSec !== null && (
              <div
                className={`floating-glass px-3 py-0.5 rounded-full flex items-center gap-1.5 font-mono-num text-xs sm:text-sm font-black ${
                  hud.missionTimerSec <= 8 ? 'text-red-400 border-red-400/60' : 'text-amber-300'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{hud.missionTimerSec}s</span>
              </div>
            )}

            {hud.waveInfo && (
              <div className="floating-glass px-3 py-0.5 rounded-full flex items-center gap-1.5 text-xs font-bold text-rose-300">
                <Swords className="w-3.5 h-3.5" />
                <span className="font-mono-num">
                  Oleada {hud.waveInfo.current}/{hud.waveInfo.total} · {hud.waveInfo.defeated}/{hud.waveInfo.needed}
                </span>
              </div>
            )}

            {hud.speedBoostActive && (
              <div className="floating-glass px-2.5 py-0.5 rounded-full flex items-center gap-1 text-[11px] font-black text-cyan-300 border-cyan-400/60">
                <Zap className="w-3 h-3 fill-current" />
                <span>TURBO</span>
              </div>
            )}
          </div>

          {hud.activeEventBanner && (
            <div
              key={hud.activeEventBanner.id}
              className="floating-glass px-3.5 py-1 rounded-full text-[11px] font-extrabold tracking-wide shadow-lg"
              style={{ color: hud.activeEventBanner.color, borderColor: `${hud.activeEventBanner.color}88` }}
            >
              ★ {hud.activeEventBanner.title}
            </div>
          )}
          {hud.comboCount >= 2 && !hud.isMemorial && (
            <div className="floating-glass px-3 py-0.5 rounded-full flex items-center gap-2">
              <span className="font-comic text-base sm:text-lg text-amber-300 leading-none">
                x{hud.comboCount} COMBO
              </span>
              <div className="w-12 h-1 bg-white/15 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400 origin-left"
                  style={{ transform: `scaleX(${hud.comboTimerRatio})` }}
                />
              </div>
            </div>
          )}

          {hud.stealthAlertRatio > 0.03 && (
            <div className="floating-glass px-3 py-1 rounded-full flex items-center gap-2">
              <Eye
                className={`w-3.5 h-3.5 ${
                  hud.stealthAlertRatio > 0.7 ? 'text-red-400' : 'text-amber-300'
                }`}
              />
              <div className="w-24 sm:w-32 h-1.5 bg-slate-900 rounded-full overflow-hidden">
                <div
                  className={`h-full origin-left ${
                    hud.stealthAlertRatio > 0.7 ? 'bg-red-500' : 'bg-amber-400'
                  }`}
                  style={{ transform: `scaleX(${hud.stealthAlertRatio})` }}
                />
              </div>
            </div>
          )}

          {hud.zoneActive && hud.zoneLabel && (
            <div className="floating-glass px-3.5 py-1.5 rounded-full flex items-center gap-2.5">
              <span className="text-[11px] font-bold text-amber-300 whitespace-nowrap">
                {Math.round(hud.zoneProgress * 100)}%
              </span>
              <div className="w-28 sm:w-44 h-2 bg-slate-900 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 origin-left"
                  style={{ transform: `scaleX(${Math.max(0.02, hud.zoneProgress)})` }}
                />
              </div>
            </div>
          )}

          {hud.channelProgress > 0 && (
            <div className="floating-glass px-3.5 py-1.5 rounded-full flex items-center gap-2">
              <div className="w-28 sm:w-40 h-2 bg-slate-900 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-400 origin-left"
                  style={{ transform: `scaleX(${Math.max(0.02, hud.channelProgress)})` }}
                />
              </div>
              <span className="text-[11px] font-mono-num font-bold text-emerald-300">
                {Math.round(hud.channelProgress * 100)}%
              </span>
            </div>
          )}

          {/* PRECISION TIMING BAR MINIGAME */}
          {hud.timingGame?.active && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onTapTiming();
              }}
              className="pointer-events-auto floating-glass px-4 py-2.5 rounded-2xl border-amber-400/60 flex flex-col items-center gap-1.5 shadow-2xl mt-2"
            >
              <div className="flex items-center justify-between w-52 sm:w-64 text-[11px] font-bold">
                <span className="text-amber-300 truncate">{hud.timingGame.label}</span>
                <span className="font-mono-num text-emerald-300">
                  {hud.timingGame.hits}/{hud.timingGame.needed}
                </span>
              </div>
              <div className="relative w-52 sm:w-64 h-4 bg-slate-950/90 rounded-full overflow-hidden border border-white/20">
                <div
                  className="absolute inset-y-0 bg-emerald-400/80"
                  style={{
                    left: `${hud.timingGame.zoneStart * 100}%`,
                    width: `${(hud.timingGame.zoneEnd - hud.timingGame.zoneStart) * 100}%`,
                  }}
                />
                <div
                  className="absolute top-0 bottom-0 w-1.5 bg-white shadow-[0_0_8px_#fff] rounded-full -translate-x-1/2"
                  style={{ left: `${hud.timingGame.cursor * 100}%` }}
                />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-white/85">
                Toca en la zona verde
              </span>
            </button>
          )}

          {radioToast && (
            <div className="floating-glass px-3 py-0.5 rounded-full text-[11px] font-bold text-amber-300 border-amber-400/60">
              {radioToast}
            </div>
          )}
          {hud.activeCallout && (
            <div key={hud.activeCallout.id} className="flex items-center gap-2 mt-1">
              {hud.activeCallout.sfxLabel && (
                <span className="font-comic text-xl sm:text-2xl px-2 py-0.5 bg-amber-300 text-red-700 rounded -rotate-6 shadow">
                  {hud.activeCallout.sfxLabel}
                </span>
              )}
              <span
                className="font-game font-black text-xs sm:text-sm tracking-wider px-3 py-0.5 rounded-full shadow-lg"
                style={{
                  backgroundColor: hud.activeCallout.color,
                  color:
                    hud.activeCallout.color === '#D62828' ||
                    hud.activeCallout.color === '#1D4ED8' ||
                    hud.activeCallout.color === '#EF4444'
                      ? '#f8fafc'
                      : '#0f172a',
                }}
              >
                {hud.activeCallout.text}
              </span>
            </div>
          )}
        </div>

        {/* Top-Right: Compact Chapter Pill + Icon-Only Floating Buttons */}
        <div className="flex items-center gap-1.5">
          <div className="floating-glass px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-bold flex items-center gap-2 hud-shadow">
            <span className="text-amber-300 font-mono-num">{hud.yearLabel}</span>
            <span className="text-emerald-300 font-mono-num" data-testid="hud-objectives">
              {hud.objectivesCollected}/{hud.objectivesTotal}
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-1">
            <button
              type="button"
              onClick={handleCycleRadio}
              className={`game-btn w-8 h-8 sm:w-9 sm:h-9 p-0 ${
                audioState.anthemPlaying ? 'game-btn-gold' : 'game-btn-dark'
              }`}
              aria-label="Radio Ecuatoriana"
              title={
                audioState.anthemPlaying
                  ? `Radio: ${audioState.currentTrackTitle} (toca para cambiar)`
                  : 'Encender Radio Ecuatoriana'
              }
            >
              <Music className={`w-3.5 h-3.5 ${audioState.anthemPlaying ? 'text-slate-950' : 'text-amber-300'}`} />
            </button>
            <button
              type="button"
              onClick={handleTapEmote}
              className="game-btn game-btn-dark w-8 h-8 sm:w-9 sm:h-9 p-0"
              aria-label="Gesto o baile rápido"
              title="Saludo / Baile / Bandera Tricolor"
            >
              <Smile className="w-3.5 h-3.5 text-pink-300" />
            </button>
            <button
              type="button"
              onClick={() => setPhotoMode(true)}
              className="game-btn game-btn-dark w-8 h-8 sm:w-9 sm:h-9 p-0"
              aria-label="Modo foto"
              title="Modo foto"
            >
              <Camera className="w-3.5 h-3.5 text-emerald-300" />
            </button>
            <button
              type="button"
              onClick={onToggleCamera}
              className={`game-btn w-8 h-8 sm:w-9 sm:h-9 p-0 ${
                hud.cameraMode === 'first'
                  ? 'game-btn-blue'
                  : hud.cameraMode === 'free'
                    ? 'game-btn-emerald'
                    : 'game-btn-dark'
              }`}
              aria-label="Cambiar cámara"
              title={
                hud.cameraMode === 'first'
                  ? 'Primera persona'
                  : hud.cameraMode === 'free'
                    ? 'Cámara libre 360°'
                    : 'Tercera persona'
              }
            >
              {hud.cameraMode === 'first' ? (
                <Eye className="w-4 h-4 text-white" />
              ) : hud.cameraMode === 'free' ? (
                <Orbit className="w-4 h-4 text-white" />
              ) : (
                <Video className="w-4 h-4 text-amber-300" />
              )}
            </button>
            <button
              type="button"
              onClick={onOpenHelp}
              className="game-btn game-btn-dark w-8 h-8 sm:w-9 sm:h-9 p-0"
              aria-label="Cómo jugar"
              title="Cómo jugar"
            >
              <HelpCircle className="w-4 h-4 text-amber-300" />
            </button>
            <button
              type="button"
              onClick={onOpenSummary}
              className="game-btn game-btn-dark w-8 h-8 sm:w-9 sm:h-9 p-0"
              aria-label="Resumen"
            >
              <BookOpen className="w-4 h-4 text-sky-300" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className={`game-btn w-8 h-8 sm:w-9 sm:h-9 p-0 ${
                muted ? 'game-btn-crimson' : 'game-btn-dark'
              }`}
              aria-label={muted ? 'Activar sonido' : 'Silenciar'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onPause}
              className="game-btn game-btn-gold w-8 h-8 sm:w-9 sm:h-9 p-0"
              aria-label="Pausa"
            >
              <Pause className="w-4 h-4 fill-current" />
            </button>
          </div>
        </div>
      </div>

      {/* BOTTOM CONTEXTUAL PROMPT (minimal pill) */}
      <div className="relative z-10 flex flex-col items-center gap-2 mt-auto mb-2">
        {hud.nearbyPrompt && !hud.timingGame?.active && (
          <button
            type="button"
            onClick={onInteract}
            className="pointer-events-auto game-btn game-btn-gold text-xs sm:text-sm px-4 py-1.5 shadow-xl"
          >
            {hud.nearbyPrompt}
          </button>
        )}

        {/* Minimal Desktop Action Strip (hidden on touch/Android where TouchControls appear) */}
        {!showTouch && (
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

      {/* TUTORIAL PREVIO OBLIGATORIO POR MINIJUEGO ARCADE */}
      {arcadeTutorialMode && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-md rounded-2xl border-2 border-amber-400/70 bg-slate-900 p-4 sm:p-5 shadow-2xl">
            <div className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
              Tutorial del Minijuego
            </div>
            <h3 className="font-headline uppercase text-2xl text-white mt-0.5">
              {arcadeTutorialMode === 'ecuavoley' ? 'Ecuavóley 3D · 3 vs 3 Oficial' : 'Coches de Madera · Calles de Quito'}
            </h3>
            {arcadeTutorialMode === 'ecuavoley' ? (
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
              onClick={onDismissArcadeTutorial}
              className="mt-4 w-full game-btn game-btn-gold text-sm py-2.5 font-black uppercase tracking-wider"
            >
              ¡Entendido · Empezar!
            </button>
          </div>
        </div>
      )}

      {/* TOUCH CONTROLS (Phones & Tablets) */}
      {showTouch && (
        <TouchControls
          hud={hud}
          showTutorial={showTutorial}
          onDismissTutorial={onDismissTutorial}
          marchCost={marchCost}
          megaCost={megaCost}
          healCost={healCost}
          onJoystick={onJoystick}
          onJump={onJump}
          onDash={onDash}
          onInteractHeld={onInteractHeld}
          onUltimate={onUltimate}
          onProtestAction={onProtestAction}
          onEcuavoleyAssist={onEcuavoleyAssist}
          onEcuavoleyAttack={onEcuavoleyAttack}
          onKartAction={onKartAction}
        />
      )}
    </div>
  );
}
