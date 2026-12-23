import { ArrowLeft, BookOpen, Check, Compass, Gem, Play, Star, TrainFront } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ERA_GROUPS, ERAS, type EraGroupMeta } from '../game/eras';
import { PORTRAIT_ASSETS } from '../game/portraits';
import type { EraDefinition, EraGroupId, SaveProgress } from '../game/types';
import { ArrowNavButton, Button, IconButton, ProgressBar, readableOn, uiConfirm, uiTick, useSwipeDrag } from './ui';

interface EpisodeAccordionScreenProps {
  save: SaveProgress;
  onSelectDifficulty: (difficulty: SaveProgress['difficulty']) => void;
  onStartEra: (eraIndex: number) => void;
  onStartFreeRoam: (eraIndex: number) => void;
  onOpenSummary: (eraId: string) => void;
  onBack: () => void;
}

const PAPER_HEX = '#fdf6e3';

const groupOf = (groupId: string) => ERA_GROUPS.find((g) => g.id === groupId);
const erasOf = (groupId: EraGroupId) => ERAS.filter((e) => e.groupId === groupId);
/** Texto legible (blanco o tinta) sobre el color de una época. */
/** Etiqueta corta del año para estaciones y flechas («Ene 2024», «1830»). */
const shortYear = (e: EraDefinition) => (e.yearLabel.length > 8 ? String(Math.floor(e.sortYear)) : e.yearLabel);
/** Duración total del rasgado del boleto antes de entrar al nivel (ms). */
const TEAR_MS = 1050;

/** Borde dentado del rasgado: dientes a lo largo del lado `side` de la pieza. */
function tornEdge(side: 'right' | 'left', teeth = 14, depth = 7): string {
  const pts: string[] = [];
  for (let i = 0; i <= teeth; i++) {
    const y = `${((i / teeth) * 100).toFixed(2)}%`;
    const inset = i % 2 === 0 ? 0 : depth;
    pts.push(side === 'right' ? `calc(100% - ${inset}px) ${y}` : `${inset}px ${y}`);
  }
  return side === 'right'
    ? `polygon(0 0, ${pts.join(', ')}, 0 100%)`
    : `polygon(100% 0, 100% 100%, ${pts.reverse().join(', ')})`;
}
const STUB_EDGE = tornEdge('right');
const BODY_EDGE = tornEdge('left');

const textOn = (bgHex: string) => (readableOn('#ffffff', bgHex, 3) === '#ffffff' ? '#ffffff' : '#111111');

/**
 * «Ruta de la Historia» en dos pasos:
 *  1. Elegir la época (estación grande).
 *  2. Elegir el capítulo de esa época: boleto de tren + vía con una estación por capítulo.
 */
export function EpisodeAccordionScreen({
  save,
  onStartEra,
  onStartFreeRoam,
  onOpenSummary,
  onBack,
}: EpisodeAccordionScreenProps) {
  const [groupId, setGroupId] = useState<EraGroupId | null>(null);
  const completedCount = ERAS.filter((e) => save.completedEras.includes(e.index)).length;

  if (!groupId) {
    return (
      <GroupPicker
        save={save}
        completedCount={completedCount}
        onBack={onBack}
        onPick={(id) => {
          uiTick();
          setGroupId(id);
        }}
      />
    );
  }

  return (
    <GroupRoute
      key={groupId}
      group={groupOf(groupId)!}
      eras={erasOf(groupId)}
      save={save}
      onBackToGroups={() => {
        uiTick();
        setGroupId(null);
      }}
      onStartEra={onStartEra}
      onStartFreeRoam={onStartFreeRoam}
      onOpenSummary={onOpenSummary}
    />
  );
}

/* ───────────── Paso 1: elegir la época ───────────── */

function GroupPicker({
  save,
  completedCount,
  onBack,
  onPick,
}: {
  save: SaveProgress;
  completedCount: number;
  onBack: () => void;
  onPick: (id: EraGroupId) => void;
}) {
  const currentGroupId = ERAS[Math.min(save.highestEraIndex, ERAS.length - 1)]?.groupId;

  return (
    <div className="fixed inset-0 z-30 flex flex-col gap-2 bg-[#0b0b0d]/88 safe-hud">
      <Header
        left={
          <Button variant="dark" size="sm" icon={ArrowLeft} onClick={onBack}>
            Menú
          </Button>
        }
        kicker="Ruta de la Historia"
        title="Elige tu estación"
        signHex="#034ea2"
        done={completedCount}
        total={ERAS.length}
      />

      <div className="flex-1 min-h-0 flex flex-col justify-center">
        <ul className="stagger-in grid grid-cols-2 sm:grid-cols-4 gap-3">
          {ERA_GROUPS.map((g, i) => {
            const eras = erasOf(g.id);
            const done = eras.filter((e) => save.completedEras.includes(e.index)).length;
            const fg = textOn(g.accentHex);
            const portraits = Array.from(new Set(eras.map((e) => e.leaderPortrait))).slice(0, 3);
            return (
              <li key={g.id} style={{ '--i': i } as CSSProperties}>
                <button
                  type="button"
                  onClick={() => onPick(g.id)}
                  className="poster-btn w-full h-full min-h-[200px] [@media(max-height:380px)]:min-h-[170px] flex-col! items-stretch! justify-start! gap-2 p-3.5 text-left"
                  style={{ backgroundColor: g.accentHex, color: fg }}
                  aria-label={`${g.span}: ${g.title}. ${done} de ${eras.length} capítulos completados`}
                >
                  <span className="flex -space-x-3 w-full" aria-hidden="true">
                    {portraits.map((pid) => (
                      <img
                        key={pid}
                        src={PORTRAIT_ASSETS[pid].src}
                        alt=""
                        className="w-12 h-12 rounded-full object-cover object-top border-2 border-black bg-[var(--paper)]"
                      />
                    ))}
                  </span>
                  <span className="block w-full">
                    <span className="block font-headline text-[30px] [@media(max-height:380px)]:text-[24px] leading-none">
                      {g.span.replace(/\s*—\s*/, '–')}
                    </span>
                    <span className="block font-sans font-bold normal-case tracking-normal text-[14px] leading-tight mt-1 line-clamp-2">{g.title}</span>
                  </span>
                  <span className="block w-full mt-auto">
                    <span className="flex items-center justify-between font-sans font-bold normal-case tracking-normal text-[13px] mb-1">
                      <span>{done}/{eras.length} capítulos</span>
                      {done === eras.length && <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" />}
                    </span>
                    <ProgressBar value={done} max={eras.length} label={`Progreso de ${g.span}`} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {/* Vía decorativa que une las épocas */}
        <div className="relative h-10 mt-2 grid grid-cols-2 sm:grid-cols-4 gap-3" aria-hidden="true">
          <span className="rail" />
          {ERA_GROUPS.map((g) => (
            <span key={g.id} className="relative z-10 flex items-center justify-center">
              {g.id === currentGroupId ? (
                <span className="w-10 h-10 rounded-full bg-[var(--ec-yellow)] border-[3px] border-black flex items-center justify-center shadow-[2px_2px_0_#000]">
                  <TrainFront className="w-5 h-5 text-black" />
                </span>
              ) : (
                <span className="w-6 h-6 rounded-full border-[3px] border-black" style={{ backgroundColor: g.accentHex }} />
              )}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ───────────── Paso 2: capítulos de la época ───────────── */

function GroupRoute({
  group,
  eras,
  save,
  onBackToGroups,
  onStartEra,
  onStartFreeRoam,
  onOpenSummary,
}: {
  group: EraGroupMeta;
  eras: EraDefinition[];
  save: SaveProgress;
  onBackToGroups: () => void;
  onStartEra: (eraIndex: number) => void;
  onStartFreeRoam: (eraIndex: number) => void;
  onOpenSummary: (eraId: string) => void;
}) {
  // Empieza en el primer capítulo sin completar de la época.
  const [pos, setPos] = useState(() => {
    const firstPending = eras.findIndex((e) => !save.completedEras.includes(e.index));
    return firstPending === -1 ? 0 : firstPending;
  });
  const [direction, setDirection] = useState<'next' | 'prev'>('next');
  const stationRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const stubRef = useRef<HTMLDivElement | null>(null);
  const [tearing, setTearing] = useState(false);
  const tearTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(tearTimer.current), []);

  const era = eras[pos] ?? eras[0];
  const portrait = PORTRAIT_ASSETS[era.leaderPortrait];
  const done = save.completedEras.includes(era.index);
  const stars = save.eraStars[era.index] ?? (done ? 1 : 0);
  const hasRelic = save.foundRelics.includes(era.id);
  const groupDone = eras.filter((e) => save.completedEras.includes(e.index)).length;
  const yearColor = readableOn(group.accentHex, PAPER_HEX);

  const select = (next: number) => {
    const clamped = Math.max(0, Math.min(eras.length - 1, next));
    if (clamped === pos) return;
    setDirection(clamped > pos ? 'next' : 'prev');
    setPos(clamped);
    uiTick();
  };

  /**
   * Rasga el boleto por la línea punteada: el cuerpo se cae, el talón con el retrato
   * crece hasta cubrir la pantalla y entonces arranca el nivel.
   */
  const enterLevel = (start: (eraIndex: number) => void) => {
    if (tearing) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const stub = stubRef.current;
    if (reduce || !stub) {
      start(era.index);
      return;
    }
    const r = stub.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    stub.style.setProperty('--tx', `${vw / 2 - (r.left + r.width / 2)}px`);
    stub.style.setProperty('--ty', `${vh / 2 - (r.top + r.height / 2)}px`);
    stub.style.setProperty('--s', String(Math.max(vw / r.width, vh / r.height) * 1.15));
    uiConfirm();
    setTearing(true);
    tearTimer.current = window.setTimeout(() => start(era.index), TEAR_MS);
  };

  const swipe = useSwipeDrag<HTMLDivElement>({
    canSwipe: (dir) => (dir === 'next' ? pos < eras.length - 1 : pos > 0),
    onSwipe: (dir) => select(pos + (dir === 'next' ? 1 : -1)),
  });

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    stationRefs.current[pos]?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  }, [pos]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') select(pos + 1);
      else if (e.key === 'ArrowLeft') select(pos - 1);
      else if (e.key === 'Backspace') onBackToGroups();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div
      className={`fixed inset-0 z-30 flex flex-col gap-2 bg-[#0b0b0d]/88 safe-hud ${tearing ? 'pointer-events-none' : ''}`}
      aria-busy={tearing || undefined}
    >
      {tearing && <div className="ticket-tear-veil" aria-hidden="true" />}
      <Header
        left={
          <Button variant="dark" size="sm" icon={ArrowLeft} onClick={onBackToGroups}>
            Épocas
          </Button>
        }
        kicker={group.title}
        title={`Estación ${group.span.replace(/\s*—\s*/, '–')}`}
        signHex={group.accentHex}
        done={groupDone}
        total={eras.length}
      />

      {/* Boleto */}
      <div className="flex-1 min-h-0 flex items-center gap-2">
        <ArrowNavButton
          direction="prev"
          label="Capítulo anterior"
          caption={pos > 0 ? shortYear(eras[pos - 1]) : undefined}
          onClick={() => select(pos - 1)}
          disabled={pos === 0}
        />

        {/* El envoltorio sigue al dedo; el boleto de dentro hace la animación de entrada. */}
        <div ref={swipe.ref} {...swipe.handlers} className={`flex-1 min-w-0 h-full max-h-[250px] flex touch-pan-y select-none ${tearing ? 'relative z-40' : 'will-change-transform'}`}>
        <article
          key={era.id}
          className={`ticket flex-1 min-w-0 flex items-stretch ${
            direction === 'next' ? 'ticket-in-next' : 'ticket-in-prev'
          } ${tearing ? 'ticket-torn' : ''}`}
          style={{ '--perf': '150px', '--stub-edge': STUB_EDGE, '--body-edge': BODY_EDGE } as CSSProperties}
          aria-label={`Capítulo ${era.index + 1}: ${era.title}`}
        >
          {/* Talón */}
          <div ref={stubRef} className="ticket-stub w-[150px] shrink-0 p-3 flex flex-col items-center justify-center gap-1.5">
            <img
              src={portrait.src}
              alt=""
              className="w-[116px] h-[116px] [@media(max-height:380px)]:w-[96px] [@media(max-height:380px)]:h-[96px] rounded-md object-cover object-top border-[3px] border-black"
              style={{ backgroundColor: group.accentHex }}
            />
            <span className="font-headline text-[15px] uppercase tracking-wider text-stone-600">
              N.º {String(era.index + 1).padStart(2, '0')}
            </span>
          </div>

          {/* Cuerpo */}
          <div className="ticket-perf ticket-body relative flex-1 min-w-0 p-3.5 [@media(max-height:380px)]:py-2.5 flex flex-col justify-between gap-2">
            <div className="min-w-0">
              <span className="font-headline text-[22px] leading-none" style={{ color: yearColor }}>
                {era.yearLabel}
              </span>
              <h2 className="font-headline uppercase text-[34px] [@media(max-height:380px)]:text-[28px] leading-[1.2] truncate">
                {era.title}
              </h2>
              <p className="text-[15px] text-stone-700 truncate">
                {era.locationLabel} · {era.leaderName}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[13px] font-bold px-2 py-0.5 rounded-sm border-2 border-black bg-white">
                {era.missionModeLabel.split('·')[0].trim()}
              </span>
              {era.isMemorial && (
                <span className="text-[13px] font-bold px-2 py-0.5 rounded-sm border-2 border-black bg-stone-200">
                  Memoria cívica
                </span>
              )}
              <span className="inline-flex items-center gap-0.5" aria-label={`${stars} de 3 estrellas`}>
                {Array.from({ length: 3 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`w-6 h-6 ${i < stars ? 'text-black fill-[var(--ec-yellow)]' : 'text-stone-300'}`}
                    aria-hidden="true"
                  />
                ))}
              </span>
              <span className="text-[11px] font-bold text-stone-600">
                ★ Completar · ★★ &gt;50% Vida · ★★★ Reliquia
              </span>
              {hasRelic && (
                <span className="inline-flex items-center gap-1 text-[13px] font-bold text-stone-700">
                  <Gem className="w-5 h-5 fill-[var(--ec-yellow)] text-black" aria-hidden="true" />
                  Reliquia
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button variant="primary" size="lg" icon={Play} iconClassName="fill-current" onClick={() => enterLevel(onStartEra)} className="flex-1">
                {done ? 'Rejugar' : 'Jugar'}
              </Button>
              <Button variant="info" icon={Compass} onClick={() => enterLevel(onStartFreeRoam)} title="Mundo abierto: recorre todo el Ecuador desde Quito">
                Pasear
              </Button>
              <IconButton icon={BookOpen} label="Resumen histórico" onClick={() => onOpenSummary(era.id)} />
            </div>

            {done && (
              <span
                className="stamp-pop absolute top-2.5 right-3 font-headline uppercase text-[18px] tracking-wider px-2 py-0.5 border-[3px] border-double border-[#1f9d55] text-[#1f9d55] rounded-md pointer-events-none"
                aria-hidden="true"
              >
                Completado
              </span>
            )}
          </div>
        </article>
        </div>

        <ArrowNavButton
          direction="next"
          label="Capítulo siguiente"
          caption={pos < eras.length - 1 ? shortYear(eras[pos + 1]) : undefined}
          onClick={() => select(pos + 1)}
          disabled={pos === eras.length - 1}
        />
      </div>

      {/* Vía con las estaciones de la época */}
      <nav aria-label={`Capítulos de ${group.span}`} className="shrink-0">
        <div className="overflow-x-auto no-scrollbar snap-x">
          <div className="flex items-end w-max mx-auto px-4">
          {eras.map((e, i) => {
            const isDone = save.completedEras.includes(e.index);
            const active = i === pos;
            return (
              <button
                key={e.id}
                ref={(el) => {
                  stationRefs.current[i] = el;
                }}
                type="button"
                onClick={() => select(i)}
                aria-current={active ? 'true' : undefined}
                aria-label={`${e.yearLabel}: ${e.title}${isDone ? ', completado' : ''}`}
                className="relative shrink-0 snap-center w-[96px] flex flex-col items-center gap-1 cursor-pointer"
              >
                <span className="relative h-12 w-full flex items-center justify-center">
                  <span className="rail" aria-hidden="true" />
                  <span
                    key={active ? 'on' : 'off'}
                    className={`relative z-10 flex items-center justify-center rounded-full border-[3px] border-black ${
                      active ? 'w-12 h-12 bg-[var(--ec-yellow)] station-pop shadow-[2px_2px_0_#000]' : 'w-8 h-8'
                    }`}
                    style={active ? undefined : { backgroundColor: isDone ? '#1f9d55' : group.accentHex }}
                  >
                    {isDone && <Check className={`${active ? 'w-6 h-6 text-black' : 'w-4 h-4 text-white'} stroke-[3]`} aria-hidden="true" />}
                    {!isDone && active && <TrainFront className="w-6 h-6 text-black" aria-hidden="true" />}
                  </span>
                </span>
                <span
                  className={`font-headline text-[15px] leading-none whitespace-nowrap ${
                    active ? 'text-[var(--ec-yellow)]' : 'text-white/75'
                  }`}
                >
                  {shortYear(e)}
                </span>
              </button>
            );
          })}
          </div>
        </div>
      </nav>
    </div>
  );
}

/* ───────────── Encabezado compartido de los dos pasos ───────────── */

function Header({
  left,
  kicker,
  title,
  signHex,
  done,
  total,
}: {
  left: React.ReactNode;
  kicker: string;
  title: string;
  /** Color del letrero (azul Ecuador o el color de la época). */
  signHex: string;
  done: number;
  total: number;
}) {
  const fg = textOn(signHex);
  return (
    <div className="shrink-0 grid grid-cols-[1fr_auto_1fr] items-start gap-3">
      <div className="justify-self-start">{left}</div>

      {/* Letrero esmaltado de estación, colgado de dos soportes */}
      <h1 className="station-sign" style={{ '--sign': signHex, color: fg } as CSSProperties}>
        <span className="station-sign-kicker">
          <TrainFront className="w-3.5 h-3.5" aria-hidden="true" />
          {kicker}
        </span>
        <span className="station-sign-title">{title}</span>
      </h1>

      {/* Contador como boleto perforado */}
      <div
        className="progress-stub justify-self-end"
        role="img"
        aria-label={`${done} de ${total} capítulos completados`}
      >
        <span className="flex items-baseline gap-1 leading-none">
          <Check className="w-4 h-4 text-[#1f9d55] stroke-[3] self-center" aria-hidden="true" />
          <span className="font-headline text-[22px]">{done}</span>
          <span className="font-headline text-[14px] text-stone-500">/{total}</span>
        </span>
        <span className="progress-stub-bar" aria-hidden="true">
          <span className="tricolor block h-full" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
        </span>
      </div>
    </div>
  );
}
