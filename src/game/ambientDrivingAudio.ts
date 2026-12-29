import type { WorldRegion } from './engine/openWorldLayout';
import type { EcuadorVehicleKind } from './engine/openWorldTraffic';
import { sfxOutput } from './volume';

export type DrivingVehicleType = 'foot' | 'bike' | 'kart' | EcuadorVehicleKind;

export type EnvironmentRegion = 'sierra' | 'costa' | 'amazonia' | 'galapagos';

export interface EnvironmentAudioOptions {
  region: EnvironmentRegion;
  raining: boolean;
  inVehicle: boolean;
  firstPerson: boolean;
  inSubway: boolean;
  speed?: number;
  dt: number;
}

const GEAR_UP_THRESHOLDS = [0.27, 0.54, 0.8] as const;
const GEAR_DOWN_THRESHOLDS = [0.21, 0.47, 0.72] as const;
const GEAR_RANGES: readonly [number, number][] = [
  [0.0, 0.27],
  [0.14, 0.54],
  [0.35, 0.8],
  [0.56, 1.1],
];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Pure Web Audio API procedural soundscape for Open World:
 * - 4-gear reactive vehicle engine synth (taxi, bus, pickup, moto, kart)
 * - Lateral slip / handbrake tire screech synthesis
 * - Ecuadorian two-tone police siren when Chapa stars > 0
 * - Regional ambient soundscapes (Sierra breeze + distant colonial bells,
 *   Costa & Galápagos LFO ocean surf, Amazonía rainforest shimmer,
 *   Metro subterráneo tunnel resonance + rail hum, rain with cabin low-pass muffler)
 */
class AmbientDrivingAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private running = false;

  // Engine nodes (4-gear reactive dual-oscillator synth)
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineSubGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private currentGear = 1;
  private lastShiftElapsed = -10;

  // Siren nodes
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;

  // Shared noise buffer
  private noiseBuf: AudioBuffer | null = null;

  // Tire screech nodes
  private screechSrc: AudioBufferSourceNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private screechFilter2: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;

  // Environment master & cabin muffler bus
  private envCabinFilter: BiquadFilterNode | null = null;
  private envMasterGain: GainNode | null = null;

  // Regional ambient bed (Sierra breeze / Costa & Galápagos surf)
  private ambientSrc: AudioBufferSourceNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientGain: GainNode | null = null;
  private surfLfoOsc: OscillatorNode | null = null;
  private surfLfoFilterGain: GainNode | null = null;
  private surfLfoAmpGain: GainNode | null = null;

  // Amazonía tropical rainforest / insect shimmer
  private rainforestSrc: AudioBufferSourceNode | null = null;
  private rainforestFilter: BiquadFilterNode | null = null;
  private rainforestGain: GainNode | null = null;
  private rainforestLfoOsc: OscillatorNode | null = null;
  private rainforestLfoGain: GainNode | null = null;

  // Rain hiss layer
  private rainSrc: AudioBufferSourceNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;

  // Metro subterráneo tunnel resonance & metallic rail hum
  private subwayNoiseSrc: AudioBufferSourceNode | null = null;
  private subwayTunnelFilter: BiquadFilterNode | null = null;
  private subwayTunnelGain: GainNode | null = null;
  private subwayRailOsc: OscillatorNode | null = null;
  private subwayRailFilter: BiquadFilterNode | null = null;
  private subwayRailGain: GainNode | null = null;

  // Environment state
  private hasEnvironmentController = false;
  private envTime = 0;
  private bellTimer = 9;

  public getCurrentGear(): number {
    return this.currentGear;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.stop();
  }

  /** Plays a deep rolling thunderstorm rumble using Web Audio API. */
  public playThunder(): void {
    if (this.muted || typeof window === 'undefined') return;
    if (!this.ensureGraph() || !this.ctx || !this.noiseBuf) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(160, now);
    filter.frequency.exponentialRampToValueAtTime(55, now + 1.8);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.envCabinFilter ?? sfxOutput(ctx));
    src.start(now);
    src.stop(now + 2.2);
  }

  /** Plays a quick playful dog bark (Firulais warning about Chapa). */
  public playDogBark(): void {
    if (this.muted || typeof window === 'undefined') return;
    if (!this.ensureGraph() || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    for (const offset of [0, 0.19]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, now + offset);
      osc.frequency.exponentialRampToValueAtTime(190, now + offset + 0.11);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.linearRampToValueAtTime(0.11, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.12);
      osc.connect(gain);
      gain.connect(sfxOutput(ctx));
      osc.start(now + offset);
      osc.stop(now + offset + 0.13);
    }
  }

  /** Plays a subtle distant Quito colonial church bell chime (inharmonic bell partials). */
  private playColonialBell(): void {
    if (this.muted || !this.ctx || !this.envCabinFilter) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const baseFreq = Math.random() < 0.5 ? 392 : 440;
    const partials: readonly [number, number, number][] = [
      [1.0, 0.011, 3.2],
      [2.0, 0.0055, 2.3],
      [2.41, 0.0035, 1.8],
      [3.0, 0.002, 1.4],
    ];
    for (const [ratio, peakGain, decaySec] of partials) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * ratio, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + decaySec);
      osc.connect(gain);
      gain.connect(this.envCabinFilter);
      osc.start(now);
      osc.stop(now + decaySec + 0.05);
    }
  }

  public stop(): void {
    this.running = false;
    const stopSource = (n: AudioScheduledSourceNode | null) => {
      if (!n) return;
      try {
        n.stop();
      } catch {
        // Ignore already-stopped nodes
      }
      try {
        n.disconnect();
      } catch {
        // Ignore already-disconnected nodes
      }
    };
    const disconnectNode = (n: AudioNode | null) => {
      if (!n) return;
      try {
        n.disconnect();
      } catch {
        // Ignore already-disconnected nodes
      }
    };

    stopSource(this.engineOsc);
    stopSource(this.engineSubOsc);
    stopSource(this.sirenOsc);
    stopSource(this.screechSrc);
    stopSource(this.ambientSrc);
    stopSource(this.surfLfoOsc);
    stopSource(this.rainforestSrc);
    stopSource(this.rainforestLfoOsc);
    stopSource(this.rainSrc);
    stopSource(this.subwayNoiseSrc);
    stopSource(this.subwayRailOsc);

    disconnectNode(this.engineSubGain);
    disconnectNode(this.engineFilter);
    disconnectNode(this.engineGain);
    disconnectNode(this.sirenGain);
    disconnectNode(this.screechFilter);
    disconnectNode(this.screechFilter2);
    disconnectNode(this.screechGain);
    disconnectNode(this.ambientFilter);
    disconnectNode(this.ambientGain);
    disconnectNode(this.surfLfoFilterGain);
    disconnectNode(this.surfLfoAmpGain);
    disconnectNode(this.rainforestFilter);
    disconnectNode(this.rainforestGain);
    disconnectNode(this.rainforestLfoGain);
    disconnectNode(this.rainFilter);
    disconnectNode(this.rainGain);
    disconnectNode(this.subwayTunnelFilter);
    disconnectNode(this.subwayTunnelGain);
    disconnectNode(this.subwayRailFilter);
    disconnectNode(this.subwayRailGain);
    disconnectNode(this.envCabinFilter);
    disconnectNode(this.envMasterGain);

    this.engineOsc = null;
    this.engineSubOsc = null;
    this.engineSubGain = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.sirenOsc = null;
    this.sirenGain = null;
    this.screechSrc = null;
    this.screechFilter = null;
    this.screechFilter2 = null;
    this.screechGain = null;
    this.envCabinFilter = null;
    this.envMasterGain = null;
    this.ambientSrc = null;
    this.ambientFilter = null;
    this.ambientGain = null;
    this.surfLfoOsc = null;
    this.surfLfoFilterGain = null;
    this.surfLfoAmpGain = null;
    this.rainforestSrc = null;
    this.rainforestFilter = null;
    this.rainforestGain = null;
    this.rainforestLfoOsc = null;
    this.rainforestLfoGain = null;
    this.rainSrc = null;
    this.rainFilter = null;
    this.rainGain = null;
    this.subwayNoiseSrc = null;
    this.subwayTunnelFilter = null;
    this.subwayTunnelGain = null;
    this.subwayRailOsc = null;
    this.subwayRailFilter = null;
    this.subwayRailGain = null;
  }

  /** Stops all active audio nodes, releases buffers, and closes the AudioContext. */
  public dispose(): void {
    this.stop();
    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      if (ctx.state !== 'closed') {
        void ctx.close().catch(() => {});
      }
    }
    this.noiseBuf = null;
    this.currentGear = 1;
    this.lastShiftElapsed = -10;
    this.hasEnvironmentController = false;
    this.envTime = 0;
    this.bellTimer = 9;
  }

  private ensureGraph(): boolean {
    if (this.muted || typeof window === 'undefined') return false;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (this.running) return true;

    const ctx = this.ctx;
    const now = ctx.currentTime;

    // 1) Engine dual-oscillator synth (sawtooth firing + triangle sub-rumble)
    const engOsc = ctx.createOscillator();
    engOsc.type = 'sawtooth';
    engOsc.frequency.setValueAtTime(55, now);
    const engSubOsc = ctx.createOscillator();
    engSubOsc.type = 'triangle';
    engSubOsc.frequency.setValueAtTime(27.5, now);
    const engSubGain = ctx.createGain();
    engSubGain.gain.setValueAtTime(0.45, now);

    const engFilter = ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.setValueAtTime(220, now);
    engFilter.Q.setValueAtTime(1.4, now);
    const engGain = ctx.createGain();
    engGain.gain.setValueAtTime(0.0001, now);

    engOsc.connect(engFilter);
    engSubOsc.connect(engSubGain);
    engSubGain.connect(engFilter);
    engFilter.connect(engGain);
    engGain.connect(sfxOutput(ctx));
    engOsc.start(now);
    engSubOsc.start(now);
    this.engineOsc = engOsc;
    this.engineSubOsc = engSubOsc;
    this.engineSubGain = engSubGain;
    this.engineFilter = engFilter;
    this.engineGain = engGain;

    // 2) Chapa two-tone siren
    const sirOsc = ctx.createOscillator();
    sirOsc.type = 'triangle';
    sirOsc.frequency.setValueAtTime(660, now);
    const sirGain = ctx.createGain();
    sirGain.gain.setValueAtTime(0.0001, now);
    sirOsc.connect(sirGain);
    sirGain.connect(sfxOutput(ctx));
    sirOsc.start(now);
    this.sirenOsc = sirOsc;
    this.sirenGain = sirGain;

    // Shared 2-second white noise buffer
    if (!this.noiseBuf || this.noiseBuf.sampleRate !== ctx.sampleRate) {
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }

    // 3) Environment master & cabin low-pass muffler bus
    const envCabinFilter = ctx.createBiquadFilter();
    envCabinFilter.type = 'lowpass';
    envCabinFilter.frequency.setValueAtTime(18000, now);
    envCabinFilter.Q.setValueAtTime(0.7, now);
    const envMasterGain = ctx.createGain();
    envMasterGain.gain.setValueAtTime(1.0, now);
    envCabinFilter.connect(envMasterGain);
    envMasterGain.connect(sfxOutput(ctx));
    this.envCabinFilter = envCabinFilter;
    this.envMasterGain = envMasterGain;

    // 4) Regional ambient bed (Sierra breeze / Costa & Galápagos LFO surf)
    const ambSrc = ctx.createBufferSource();
    ambSrc.buffer = this.noiseBuf;
    ambSrc.loop = true;
    const ambFilter = ctx.createBiquadFilter();
    ambFilter.type = 'lowpass';
    ambFilter.frequency.setValueAtTime(340, now);
    ambFilter.Q.setValueAtTime(0.8, now);
    const ambGain = ctx.createGain();
    ambGain.gain.setValueAtTime(0.0001, now);
    ambSrc.connect(ambFilter);
    ambFilter.connect(ambGain);
    ambGain.connect(envCabinFilter);
    ambSrc.start(now);
    this.ambientSrc = ambSrc;
    this.ambientFilter = ambFilter;
    this.ambientGain = ambGain;

    // LFO for rhythmic Pacific surf waves (~7s period)
    const surfLfo = ctx.createOscillator();
    surfLfo.type = 'sine';
    surfLfo.frequency.setValueAtTime(0.14, now);
    const surfLfoFilterGain = ctx.createGain();
    surfLfoFilterGain.gain.setValueAtTime(0, now);
    const surfLfoAmpGain = ctx.createGain();
    surfLfoAmpGain.gain.setValueAtTime(0, now);
    surfLfo.connect(surfLfoFilterGain);
    surfLfoFilterGain.connect(ambFilter.frequency);
    surfLfo.connect(surfLfoAmpGain);
    surfLfoAmpGain.connect(ambGain.gain);
    surfLfo.start(now);
    this.surfLfoOsc = surfLfo;
    this.surfLfoFilterGain = surfLfoFilterGain;
    this.surfLfoAmpGain = surfLfoAmpGain;

    // 5) Amazonía tropical insect / rainforest shimmer
    const rfSrc = ctx.createBufferSource();
    rfSrc.buffer = this.noiseBuf;
    rfSrc.loop = true;
    const rfFilter = ctx.createBiquadFilter();
    rfFilter.type = 'bandpass';
    rfFilter.frequency.setValueAtTime(4100, now);
    rfFilter.Q.setValueAtTime(2.6, now);
    const rfGain = ctx.createGain();
    rfGain.gain.setValueAtTime(0.0001, now);
    rfSrc.connect(rfFilter);
    rfFilter.connect(rfGain);
    rfGain.connect(envCabinFilter);
    rfSrc.start(now);
    this.rainforestSrc = rfSrc;
    this.rainforestFilter = rfFilter;
    this.rainforestGain = rfGain;

    const rfLfo = ctx.createOscillator();
    rfLfo.type = 'sine';
    rfLfo.frequency.setValueAtTime(3.2, now);
    const rfLfoGain = ctx.createGain();
    rfLfoGain.gain.setValueAtTime(420, now);
    rfLfo.connect(rfLfoGain);
    rfLfoGain.connect(rfFilter.frequency);
    rfLfo.start(now);
    this.rainforestLfoOsc = rfLfo;
    this.rainforestLfoGain = rfLfoGain;

    // 6) Dedicated rain hiss layer (muffled automatically by envCabinFilter)
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = this.noiseBuf;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.setValueAtTime(1450, now);
    rainFilter.Q.setValueAtTime(0.65, now);
    const rainGain = ctx.createGain();
    rainGain.gain.setValueAtTime(0.0001, now);
    rainSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(envCabinFilter);
    rainSrc.start(now);
    this.rainSrc = rainSrc;
    this.rainFilter = rainFilter;
    this.rainGain = rainGain;

    // 7) Metro subterráneo tunnel resonance + metallic rail hum
    const subNoiseSrc = ctx.createBufferSource();
    subNoiseSrc.buffer = this.noiseBuf;
    subNoiseSrc.loop = true;
    const subTunnelFilter = ctx.createBiquadFilter();
    subTunnelFilter.type = 'bandpass';
    subTunnelFilter.frequency.setValueAtTime(115, now);
    subTunnelFilter.Q.setValueAtTime(4.2, now);
    const subTunnelGain = ctx.createGain();
    subTunnelGain.gain.setValueAtTime(0.0001, now);
    subNoiseSrc.connect(subTunnelFilter);
    subTunnelFilter.connect(subTunnelGain);
    subTunnelGain.connect(envCabinFilter);
    subNoiseSrc.start(now);
    this.subwayNoiseSrc = subNoiseSrc;
    this.subwayTunnelFilter = subTunnelFilter;
    this.subwayTunnelGain = subTunnelGain;

    const subRailOsc = ctx.createOscillator();
    subRailOsc.type = 'triangle';
    subRailOsc.frequency.setValueAtTime(185, now);
    const subRailFilter = ctx.createBiquadFilter();
    subRailFilter.type = 'bandpass';
    subRailFilter.frequency.setValueAtTime(320, now);
    subRailFilter.Q.setValueAtTime(3.2, now);
    const subRailGain = ctx.createGain();
    subRailGain.gain.setValueAtTime(0.0001, now);
    subRailOsc.connect(subRailFilter);
    subRailFilter.connect(subRailGain);
    subRailGain.connect(envCabinFilter);
    subRailOsc.start(now);
    this.subwayRailOsc = subRailOsc;
    this.subwayRailFilter = subRailFilter;
    this.subwayRailGain = subRailGain;

    // 8) Tire drift / hard-braking screech (dual resonant bandpass)
    const scrSrc = ctx.createBufferSource();
    scrSrc.buffer = this.noiseBuf;
    scrSrc.loop = true;
    const scrFilter = ctx.createBiquadFilter();
    scrFilter.type = 'bandpass';
    scrFilter.frequency.setValueAtTime(1750, now);
    scrFilter.Q.setValueAtTime(7.5, now);
    const scrFilter2 = ctx.createBiquadFilter();
    scrFilter2.type = 'bandpass';
    scrFilter2.frequency.setValueAtTime(2650, now);
    scrFilter2.Q.setValueAtTime(9.5, now);
    const scrGain = ctx.createGain();
    scrGain.gain.setValueAtTime(0.0001, now);
    scrSrc.connect(scrFilter);
    scrSrc.connect(scrFilter2);
    scrFilter.connect(scrGain);
    scrFilter2.connect(scrGain);
    scrGain.connect(sfxOutput(ctx));
    scrSrc.start(now);
    this.screechSrc = scrSrc;
    this.screechFilter = scrFilter;
    this.screechFilter2 = scrFilter2;
    this.screechGain = scrGain;

    this.running = true;
    return true;
  }

  /**
   * Updates the procedural regional soundscape, rain, subway ambience, and
   * vehicle cabin low-pass muffler filter.
   */
  public updateEnvironment(opts: EnvironmentAudioOptions): void {
    const dt = clamp(opts.dt || 0, 0, 0.25);
    this.envTime += dt;
    this.hasEnvironmentController = true;

    if (this.muted) return;
    if (!this.ensureGraph() || !this.ctx) return;

    const now = this.ctx.currentTime;
    const { region, raining, inVehicle, firstPerson, inSubway, speed = 0 } = opts;

    // Cabin low-pass muffler: warm enclosed cabin in first-person vehicle, milder in 3rd-person
    if (this.envCabinFilter && this.envMasterGain) {
      if (inVehicle && firstPerson) {
        this.envCabinFilter.frequency.setTargetAtTime(520, now, 0.14);
        this.envMasterGain.gain.setTargetAtTime(0.62, now, 0.14);
      } else if (inVehicle) {
        this.envCabinFilter.frequency.setTargetAtTime(1650, now, 0.14);
        this.envMasterGain.gain.setTargetAtTime(0.84, now, 0.14);
      } else {
        this.envCabinFilter.frequency.setTargetAtTime(18000, now, 0.18);
        this.envMasterGain.gain.setTargetAtTime(1.0, now, 0.18);
      }
    }

    // Metro subterráneo overrides surface weather/regional ambience
    if (inSubway) {
      const speedNorm = clamp(Math.abs(speed) / 28, 0, 1.2);
      if (this.subwayTunnelFilter && this.subwayTunnelGain) {
        this.subwayTunnelFilter.frequency.setTargetAtTime(105 + speedNorm * 45, now, 0.18);
        this.subwayTunnelGain.gain.setTargetAtTime(0.032 + speedNorm * 0.025, now, 0.2);
      }
      if (this.subwayRailOsc && this.subwayRailFilter && this.subwayRailGain) {
        this.subwayRailOsc.frequency.setTargetAtTime(165 + speedNorm * 110, now, 0.12);
        this.subwayRailFilter.frequency.setTargetAtTime(280 + speedNorm * 220, now, 0.15);
        this.subwayRailGain.gain.setTargetAtTime(0.008 + speedNorm * 0.016, now, 0.18);
      }
      if (this.ambientGain) this.ambientGain.gain.setTargetAtTime(0.0001, now, 0.22);
      if (this.surfLfoFilterGain) this.surfLfoFilterGain.gain.setTargetAtTime(0, now, 0.2);
      if (this.surfLfoAmpGain) this.surfLfoAmpGain.gain.setTargetAtTime(0, now, 0.2);
      if (this.rainforestGain) this.rainforestGain.gain.setTargetAtTime(0.0001, now, 0.22);
      if (this.rainGain) this.rainGain.gain.setTargetAtTime(0.0001, now, 0.22);
      return;
    }

    // Fade out subway layers when above ground
    if (this.subwayTunnelGain) this.subwayTunnelGain.gain.setTargetAtTime(0.0001, now, 0.22);
    if (this.subwayRailGain) this.subwayRailGain.gain.setTargetAtTime(0.0001, now, 0.22);

    // Rain hiss layer
    if (this.rainFilter && this.rainGain) {
      if (raining) {
        this.rainFilter.frequency.setTargetAtTime(inVehicle && firstPerson ? 920 : 1480, now, 0.2);
        this.rainGain.gain.setTargetAtTime(0.032, now, 0.25);
      } else {
        this.rainGain.gain.setTargetAtTime(0.0001, now, 0.3);
      }
    }

    // Regional ambient beds
    if (region === 'costa' || region === 'galapagos') {
      // Rhythmic ocean surf waves (LFO-modulated low-pass noise)
      if (this.ambientFilter && this.ambientGain) {
        this.ambientFilter.frequency.setTargetAtTime(360, now, 0.25);
        this.ambientGain.gain.setTargetAtTime(0.02, now, 0.25);
      }
      if (this.surfLfoFilterGain) this.surfLfoFilterGain.gain.setTargetAtTime(185, now, 0.25);
      if (this.surfLfoAmpGain) this.surfLfoAmpGain.gain.setTargetAtTime(0.009, now, 0.25);
      if (this.rainforestGain) this.rainforestGain.gain.setTargetAtTime(0.0001, now, 0.25);
    } else if (region === 'amazonia') {
      // Lush tropical canopy breeze + high-frequency insect/rainforest shimmer
      if (this.ambientFilter && this.ambientGain) {
        this.ambientFilter.frequency.setTargetAtTime(440, now, 0.25);
        this.ambientGain.gain.setTargetAtTime(0.011, now, 0.25);
      }
      if (this.surfLfoFilterGain) this.surfLfoFilterGain.gain.setTargetAtTime(0, now, 0.25);
      if (this.surfLfoAmpGain) this.surfLfoAmpGain.gain.setTargetAtTime(0, now, 0.25);
      if (this.rainforestGain) this.rainforestGain.gain.setTargetAtTime(0.014, now, 0.25);
    } else {
      // Sierra: gentle high-altitude Andean breeze + occasional subtle distant colonial bell chime
      const breezeSweep = 260 + Math.sin(this.envTime * 0.32) * 75;
      if (this.ambientFilter && this.ambientGain) {
        this.ambientFilter.frequency.setTargetAtTime(breezeSweep, now, 0.28);
        this.ambientGain.gain.setTargetAtTime(0.012, now, 0.28);
      }
      if (this.surfLfoFilterGain) this.surfLfoFilterGain.gain.setTargetAtTime(0, now, 0.25);
      if (this.surfLfoAmpGain) this.surfLfoAmpGain.gain.setTargetAtTime(0, now, 0.25);
      if (this.rainforestGain) this.rainforestGain.gain.setTargetAtTime(0.0001, now, 0.25);

      this.bellTimer -= dt;
      if (this.bellTimer <= 0) {
        this.bellTimer = 14 + Math.random() * 16;
        this.playColonialBell();
      }
    }
  }

  /** Computes 4-gear shift state and normalized RPM (0.15..1.0) with hysteresis. */
  private computeEngineGearAndRpm(
    vehicle: DrivingVehicleType,
    speedMps: number,
    elapsed: number,
  ): { rpm: number; shiftDip: number; baseFreq: number } {
    const absSpeed = Math.max(0, speedMps);
    const baseFreq =
      vehicle === 'moto'
        ? 86
        : vehicle === 'kart'
          ? 72
          : vehicle === 'bus'
            ? 40
            : vehicle === 'pickup'
              ? 48
              : 56;
    const maxSpeed =
      vehicle === 'moto'
        ? 34
        : vehicle === 'kart'
          ? 30
          : vehicle === 'bus'
            ? 20
            : vehicle === 'pickup'
              ? 26
              : 28;

    const normSpeed = clamp(absSpeed / maxSpeed, 0, 1.15);

    if (absSpeed < 0.5) {
      this.currentGear = 1;
    } else {
      // Upshift with hysteresis
      while (
        this.currentGear < 4 &&
        normSpeed >= GEAR_UP_THRESHOLDS[this.currentGear - 1]
      ) {
        this.currentGear += 1;
        this.lastShiftElapsed = elapsed;
      }
      // Downshift with hysteresis
      while (
        this.currentGear > 1 &&
        normSpeed < GEAR_DOWN_THRESHOLDS[this.currentGear - 2]
      ) {
        this.currentGear -= 1;
      }
    }

    const [lo, hi] = GEAR_RANGES[this.currentGear - 1];
    const gearProgress = clamp((normSpeed - lo) / Math.max(0.01, hi - lo), 0, 1);
    const rpm = 0.16 + gearProgress * 0.84;

    // Brief mechanical torque/exhaust dip during upshift (~90ms)
    const sinceShift = elapsed - this.lastShiftElapsed;
    const shiftDip = sinceShift >= 0 && sinceShift < 0.09 ? 0.72 : 1.0;

    return { rpm, shiftDip, baseFreq };
  }

  public update(params: {
    vehicle: DrivingVehicleType;
    speedMps: number;
    drifting: boolean;
    wantedStars: number;
    region: WorldRegion;
    raining: boolean;
    elapsed: number;
    skidIntensity?: number;
  }): void {
    const {
      vehicle,
      speedMps,
      drifting,
      wantedStars,
      region,
      raining,
      elapsed,
      skidIntensity = 0,
    } = params;

    const motorized = vehicle !== 'foot' && vehicle !== 'bike';
    const engineState = motorized
      ? this.computeEngineGearAndRpm(vehicle, speedMps, elapsed)
      : ((this.currentGear = 1), null);

    if (this.muted) return;
    if (!this.ensureGraph() || !this.ctx) return;

    const now = this.ctx.currentTime;

    // 4-gear reactive engine RPM
    if (this.engineOsc && this.engineSubOsc && this.engineGain && this.engineFilter) {
      if (motorized && engineState) {
        const { rpm, shiftDip, baseFreq } = engineState;
        const targetFreq = baseFreq * (0.85 + rpm * 1.65) * (0.94 + shiftDip * 0.06);
        const filterFreq = (170 + rpm * 520 + (this.currentGear - 1) * 35) * shiftDip;
        const targetGain = (0.032 + rpm * 0.042 + Math.min(0.014, speedMps * 0.0005)) * shiftDip;

        this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.045);
        this.engineSubOsc.frequency.setTargetAtTime(targetFreq * 0.5, now, 0.045);
        this.engineFilter.frequency.setTargetAtTime(filterFreq, now, 0.05);
        this.engineGain.gain.setTargetAtTime(targetGain, now, 0.055);
      } else {
        this.engineGain.gain.setTargetAtTime(0.0001, now, 0.08);
      }
    }

    // Tire screech on handbrake drift, lateral slip, or hard braking
    if (this.screechGain && this.screechFilter && this.screechFilter2) {
      const driftFactor = drifting && speedMps > 8 ? clamp((speedMps - 8) / 14, 0.35, 1) : 0;
      const effectiveSkid = Math.max(driftFactor, clamp(skidIntensity, 0, 1));
      if (effectiveSkid > 0.04) {
        this.screechFilter.frequency.setTargetAtTime(1550 + effectiveSkid * 520, now, 0.04);
        this.screechFilter2.frequency.setTargetAtTime(2400 + effectiveSkid * 680, now, 0.04);
        this.screechGain.gain.setTargetAtTime(0.008 + effectiveSkid * 0.044, now, 0.04);
      } else {
        this.screechGain.gain.setTargetAtTime(0.0001, now, 0.05);
      }
    }

    // Police two-tone siren when wanted
    if (this.sirenOsc && this.sirenGain) {
      if (wantedStars > 0) {
        const hi = Math.floor(elapsed * 2.4) % 2 === 0;
        this.sirenOsc.frequency.setTargetAtTime(hi ? 860 : 640, now, 0.03);
        this.sirenGain.gain.setTargetAtTime(0.022 + wantedStars * 0.008, now, 0.08);
      } else {
        this.sirenGain.gain.setTargetAtTime(0.0001, now, 0.1);
      }
    }

    // Legacy fallback for callers that only invoke update() without updateEnvironment()
    if (!this.hasEnvironmentController && this.ambientFilter && this.ambientGain) {
      if (raining) {
        if (this.rainGain) this.rainGain.gain.setTargetAtTime(0.028, now, 0.25);
        this.ambientGain.gain.setTargetAtTime(0.006, now, 0.25);
      } else {
        if (this.rainGain) this.rainGain.gain.setTargetAtTime(0.0001, now, 0.25);
        if (region === 'costa' || region === 'galapagos') {
          const wave = 340 + Math.sin(elapsed * 0.55) * 140;
          this.ambientFilter.frequency.setTargetAtTime(wave, now, 0.25);
          this.ambientGain.gain.setTargetAtTime(0.016, now, 0.25);
        } else if (region === 'amazonia') {
          this.ambientFilter.frequency.setTargetAtTime(760, now, 0.25);
          this.ambientGain.gain.setTargetAtTime(0.015, now, 0.25);
        } else {
          this.ambientFilter.frequency.setTargetAtTime(280, now, 0.28);
          this.ambientGain.gain.setTargetAtTime(0.008, now, 0.3);
        }
      }
    }
  }
}

export const ambientDrivingAudio = new AmbientDrivingAudio();
