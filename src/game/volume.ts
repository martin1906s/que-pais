/** Volumen elegido en Ajustes. Todas las salidas de sonido del juego lo consultan. */
export interface Volumes {
  /** Música y radio, 0..1. */
  music: number;
  /** Efectos, voces, motores y ambiente, 0..1. */
  sfx: number;
}

const current: Volumes = { music: 1, sfx: 1 };
const listeners = new Set<(v: Volumes) => void>();
const buses = new Set<{ node: GainNode; ctx: AudioContext }>();
const busByContext = new WeakMap<BaseAudioContext, GainNode>();

const clamp01 = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1);

export function getVolumes(): Readonly<Volumes> {
  return current;
}

export function onVolumeChange(listener: (v: Volumes) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setVolumes(next: Volumes): void {
  const music = clamp01(next.music);
  const sfx = clamp01(next.sfx);
  if (music === current.music && sfx === current.sfx) return;
  current.music = music;
  current.sfx = sfx;
  for (const { node, ctx } of buses) node.gain.setTargetAtTime(sfx, ctx.currentTime, 0.02);
  for (const listener of listeners) listener(current);
}

/** Salida común de efectos de un AudioContext: conectar aquí en vez de a `destination`. */
export function sfxOutput(ctx: AudioContext): GainNode {
  let node = busByContext.get(ctx);
  if (!node) {
    node = ctx.createGain();
    node.gain.value = current.sfx;
    node.connect(ctx.destination);
    busByContext.set(ctx, node);
    buses.add({ node, ctx });
  }
  return node;
}
