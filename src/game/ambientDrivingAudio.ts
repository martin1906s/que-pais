import type { WorldRegion } from './engine/openWorldLayout';
import type { EcuadorVehicleKind } from './engine/openWorldTraffic';

export type DrivingVehicleType = 'foot' | 'bike' | 'kart' | EcuadorVehicleKind;

/**
 * Pure Web Audio API procedural soundscape for Open World:
 * - Vehicle engine RPM pitch/volume curve (taxi, bus, pickup, moto, kart)
 * - Handbrake tire screech on fast drifts
 * - Ecuadorian two-tone police siren when Chapa stars > 0
 * - Soft regional ambience (Pacific surf, tropical rain/wind)
 */
class AmbientDrivingAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private running = false;

  // Engine nodes
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  // Siren nodes
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;

  // Noise bed (ambient + tire screech)
  private noiseBuf: AudioBuffer | null = null;
  private ambientSrc: AudioBufferSourceNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientGain: GainNode | null = null;

  private screechSrc: AudioBufferSourceNode | null = null;
  private screechGain: GainNode | null = null;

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
    gain.connect(ctx.destination);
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
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.13);
    }
  }

  public stop(): void {
    this.running = false;
    const stopNode = (n: AudioScheduledSourceNode | null) => {
      if (!n) return;
      try {
        n.stop();
        n.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    };
    stopNode(this.engineOsc);
    stopNode(this.sirenOsc);
    stopNode(this.ambientSrc);
    stopNode(this.screechSrc);
    this.engineOsc = null;
    this.engineGain = null;
    this.engineFilter = null;
    this.sirenOsc = null;
    this.sirenGain = null;
    this.ambientSrc = null;
    this.ambientFilter = null;
    this.ambientGain = null;
    this.screechSrc = null;
    this.screechGain = null;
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

    // 1) Engine oscillator
    const engOsc = ctx.createOscillator();
    engOsc.type = 'sawtooth';
    engOsc.frequency.setValueAtTime(55, now);
    const engFilter = ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.setValueAtTime(220, now);
    const engGain = ctx.createGain();
    engGain.gain.setValueAtTime(0.0001, now);
    engOsc.connect(engFilter);
    engFilter.connect(engGain);
    engGain.connect(ctx.destination);
    engOsc.start(now);
    this.engineOsc = engOsc;
    this.engineFilter = engFilter;
    this.engineGain = engGain;

    // 2) Chapa two-tone siren
    const sirOsc = ctx.createOscillator();
    sirOsc.type = 'triangle';
    sirOsc.frequency.setValueAtTime(660, now);
    const sirGain = ctx.createGain();
    sirGain.gain.setValueAtTime(0.0001, now);
    sirOsc.connect(sirGain);
    sirGain.connect(ctx.destination);
    sirOsc.start(now);
    this.sirenOsc = sirOsc;
    this.sirenGain = sirGain;

    // Shared 2-second noise buffer
    if (!this.noiseBuf || this.noiseBuf.sampleRate !== ctx.sampleRate) {
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }

    // 3) Regional ambient noise bed (ocean waves / rain / breeze)
    const ambSrc = ctx.createBufferSource();
    ambSrc.buffer = this.noiseBuf;
    ambSrc.loop = true;
    const ambFilter = ctx.createBiquadFilter();
    ambFilter.type = 'bandpass';
    ambFilter.frequency.setValueAtTime(480, now);
    ambFilter.Q.setValueAtTime(0.7, now);
    const ambGain = ctx.createGain();
    ambGain.gain.setValueAtTime(0.0001, now);
    ambSrc.connect(ambFilter);
    ambFilter.connect(ambGain);
    ambGain.connect(ctx.destination);
    ambSrc.start(now);
    this.ambientSrc = ambSrc;
    this.ambientFilter = ambFilter;
    this.ambientGain = ambGain;

    // 4) Tire drift screech
    const scrSrc = ctx.createBufferSource();
    scrSrc.buffer = this.noiseBuf;
    scrSrc.loop = true;
    const scrFilter = ctx.createBiquadFilter();
    scrFilter.type = 'bandpass';
    scrFilter.frequency.setValueAtTime(1750, now);
    scrFilter.Q.setValueAtTime(7.5, now);
    const scrGain = ctx.createGain();
    scrGain.gain.setValueAtTime(0.0001, now);
    scrSrc.connect(scrFilter);
    scrFilter.connect(scrGain);
    scrGain.connect(ctx.destination);
    scrSrc.start(now);
    this.screechSrc = scrSrc;
    this.screechGain = scrGain;

    this.running = true;
    return true;
  }

  public update(params: {
    vehicle: DrivingVehicleType;
    speedMps: number;
    drifting: boolean;
    wantedStars: number;
    region: WorldRegion;
    raining: boolean;
    elapsed: number;
  }): void {
    if (this.muted) return;
    if (!this.ensureGraph() || !this.ctx) return;

    const now = this.ctx.currentTime;
    const { vehicle, speedMps, drifting, wantedStars, region, raining, elapsed } = params;

    // Engine RPM
    if (this.engineOsc && this.engineGain && this.engineFilter) {
      const motorized = vehicle !== 'foot' && vehicle !== 'bike';
      if (motorized) {
        const baseFreq =
          vehicle === 'moto' ? 88 : vehicle === 'bus' ? 42 : vehicle === 'pickup' ? 50 : 58;
        const ratio = Math.min(1.6, speedMps / 22);
        const gearMod = ((speedMps % 9) / 9) * 18;
        this.engineOsc.frequency.setTargetAtTime(baseFreq + ratio * 62 + gearMod, now, 0.06);
        this.engineFilter.frequency.setTargetAtTime(180 + ratio * 380, now, 0.06);
        this.engineGain.gain.setTargetAtTime(0.035 + Math.min(0.045, speedMps * 0.002), now, 0.08);
      } else {
        this.engineGain.gain.setTargetAtTime(0.0001, now, 0.08);
      }
    }

    // Tire screech on handbrake drift
    if (this.screechGain) {
      const target = drifting && speedMps > 8 ? 0.045 : 0.0001;
      this.screechGain.gain.setTargetAtTime(target, now, 0.05);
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

    // Regional ambient bed (surf / rain / jungle)
    if (this.ambientFilter && this.ambientGain) {
      if (raining) {
        this.ambientFilter.frequency.setTargetAtTime(1100, now, 0.25);
        this.ambientGain.gain.setTargetAtTime(0.028, now, 0.25);
      } else if (region === 'costa' || region === 'galapagos') {
        const wave = 340 + Math.sin(elapsed * 0.55) * 140;
        this.ambientFilter.frequency.setTargetAtTime(wave, now, 0.25);
        this.ambientGain.gain.setTargetAtTime(0.016, now, 0.25);
      } else if (region === 'amazonia') {
        this.ambientFilter.frequency.setTargetAtTime(760, now, 0.25);
        this.ambientGain.gain.setTargetAtTime(0.015, now, 0.25);
      } else {
        this.ambientGain.gain.setTargetAtTime(0.005, now, 0.3);
      }
    }
  }
}

export const ambientDrivingAudio = new AmbientDrivingAudio();
