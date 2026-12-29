import type { OnomatopoeiaSfx } from './types';
import { sfxOutput } from './volume';

export class EcuadorAudioSynth {
  private ctx: AudioContext | null = null;
  private muted: boolean;
  private rainGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(sfxOutput(ctx));
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoiseBurst(duration: number, volume: number, delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(gain);
    gain.connect(sfxOutput(ctx));
    src.start(now);
  }

  private jitter(): number {
    return 0.92 + Math.random() * 0.16;
  }

  public playOnomatopoeia(sfx: OnomatopoeiaSfx): void {
    switch (sfx) {
      case 'boom':
        this.playTone(135, 38, 0.28, 'sine', 0.22);
        this.playNoiseBurst(0.18, 0.14);
        break;
      case 'chuta':
        // Classic comic descending trombone/slide groan
        this.playTone(420, 290, 0.16, 'sawtooth', 0.09, 0);
        this.playTone(280, 145, 0.28, 'sawtooth', 0.1, 0.15);
        break;
      case 'tren':
        // Steam locomotive double horn whistle
        this.playTone(587.3, 587.3, 0.22, 'triangle', 0.12, 0);
        this.playTone(740, 740, 0.22, 'triangle', 0.1, 0);
        this.playTone(587.3, 554, 0.34, 'triangle', 0.12, 0.26);
        this.playTone(740, 698, 0.34, 'triangle', 0.1, 0.26);
        this.playNoiseBurst(0.14, 0.08, 0.06);
        break;
      case 'billete':
        // Bright cash-register ka-ching!
        this.playTone(987.7, 987.7, 0.09, 'square', 0.07, 0);
        this.playTone(1318.5, 1318.5, 0.24, 'triangle', 0.14, 0.07);
        this.playTone(1975.5, 1975.5, 0.18, 'sine', 0.09, 0.09);
        break;
      case 'sirena':
        // Emergency police siren sweep
        this.playTone(540, 920, 0.22, 'sawtooth', 0.07, 0);
        this.playTone(920, 560, 0.24, 'sawtooth', 0.07, 0.22);
        break;
      case 'corte_micro':
        // QuitoRock mic feedback squeal + abrupt switch cut pop!
        this.playTone(1450, 2250, 0.16, 'sine', 0.09, 0);
        this.playTone(180, 55, 0.09, 'square', 0.12, 0.17);
        this.playNoiseBurst(0.06, 0.11, 0.17);
        break;
      case 'aplauso':
        // Festive Andean brass & crowd cheer chord
        this.playTone(523.25, 523.25, 0.16, 'triangle', 0.13, 0);
        this.playTone(659.25, 659.25, 0.18, 'triangle', 0.13, 0.07);
        this.playTone(783.99, 783.99, 0.28, 'triangle', 0.15, 0.14);
        this.playNoiseBurst(0.24, 0.06, 0.1);
        break;
      case 'justicia':
        // Resonant civic chime chord
        this.playTone(440, 440, 0.32, 'sine', 0.13, 0);
        this.playTone(659.25, 659.25, 0.36, 'triangle', 0.12, 0.08);
        this.playTone(880, 880, 0.42, 'sine', 0.12, 0.16);
        break;
      case 'zas':
        // Comic whip-crack / punch impact
        this.playTone(760, 140, 0.12, 'sawtooth', 0.13, 0);
        this.playNoiseBurst(0.09, 0.13, 0.02);
        break;
      case 'apagon':
        // Power grid blackout transformer wind-down
        this.playTone(260, 48, 0.36, 'sawtooth', 0.1, 0);
        this.playTone(130, 36, 0.36, 'triangle', 0.12, 0.04);
        break;
    }
  }

  public playJump(): void {
    const j = this.jitter();
    this.playTone(260 * j, 520 * j, 0.13, 'triangle', 0.14);
  }

  public playLand(): void {
    const j = this.jitter();
    this.playTone(130 * j, 65 * j, 0.08, 'sine', 0.12);
  }

  public playDash(): void {
    const j = this.jitter();
    this.playTone(420 * j, 190 * j, 0.14, 'sawtooth', 0.08);
    this.playTone(620 * j, 340 * j, 0.11, 'triangle', 0.09, 0.02);
  }

  public playDenuncia(hitCount: number): void {
    const j = this.jitter();
    this.playTone(330 * j, 495 * j, 0.16, 'sawtooth', 0.11);
    this.playTone(440 * j, 660 * j, 0.18, 'triangle', 0.14, 0.03);
    if (hitCount > 0) {
      this.playTone(660, 880, 0.14, 'square', 0.09, 0.06);
      this.playNoiseBurst(0.08, 0.1, 0.04);
    }
  }

  public playPickup(): void {
    const j = this.jitter();
    this.playTone(587 * j, 587 * j, 0.11, 'triangle', 0.14, 0);
    this.playTone(698 * j, 698 * j, 0.11, 'triangle', 0.14, 0.06);
    this.playTone(880 * j, 880 * j, 0.18, 'sine', 0.15, 0.12);
  }

  public playTelegraph(): void {
    this.playTone(320, 680, 0.24, 'sawtooth', 0.06);
  }

  public playHurt(): void {
    const j = this.jitter();
    this.playTone(210 * j, 75 * j, 0.24, 'sawtooth', 0.16);
    this.playTone(165 * j, 90 * j, 0.2, 'square', 0.1, 0.03);
  }

  public playDialoguePop(): void {
    const j = this.jitter();
    this.playTone(480 * j, 610 * j, 0.07, 'triangle', 0.1);
  }

  public playChoice(isHonest: boolean): void {
    if (isHonest) {
      this.playOnomatopoeia('justicia');
    } else {
      this.playOnomatopoeia('billete');
    }
  }

  public playVictoryFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
    const times = [0, 0.11, 0.22, 0.34, 0.48, 0.6];
    notes.forEach((n, idx) => {
      this.playTone(n, n, idx === notes.length - 1 ? 0.42 : 0.14, 'triangle', 0.15, times[idx]);
    });
  }

  public playDefeatSting(): void {
    this.playTone(392, 370, 0.22, 'sawtooth', 0.1, 0);
    this.playTone(349, 330, 0.22, 'sawtooth', 0.1, 0.22);
    this.playTone(311, 233, 0.48, 'sawtooth', 0.12, 0.44);
  }

  /** Soft respectful warm chime for commemorative memorial cutscenes */
  public playMemorialChime(): void {
    this.playTone(392.0, 392.0, 1.1, 'sine', 0.08, 0);
    this.playTone(493.88, 493.88, 1.1, 'sine', 0.06, 0.22);
    this.playTone(587.33, 587.33, 1.5, 'sine', 0.07, 0.45);
  }

  /** Synthesized 40,000-fan stadium crowd roar + triumphant horn chord on GOAL! (100% offline) */
  public playStadiumGoalRoar(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const duration = 6.2;
    const sampleRate = ctx.sampleRate;
    const bufferSize = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
    const data = buffer.getChannelData(0);
    // Warm pink-ish noise
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.08) * 1.4;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.linearRampToValueAtTime(1050, now + 0.65);
    filter.frequency.linearRampToValueAtTime(780, now + duration);
    filter.Q.setValueAtTime(0.65, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.35);
    gain.gain.setValueAtTime(0.3, now + 3.4);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(sfxOutput(ctx));
    noise.start(now);
    noise.stop(now + duration);

    // Triumphant brass fanfare over the crowd
    this.playTone(392.0, 392.0, 0.35, 'triangle', 0.14, 0.08);
    this.playTone(523.25, 523.25, 0.45, 'triangle', 0.16, 0.42);
    this.playTone(659.25, 659.25, 0.65, 'triangle', 0.16, 0.85);
    this.playTone(783.99, 783.99, 1.35, 'triangle', 0.18, 1.45);
  }

  /** Toggle soft continuous synthesized rain noise during rainy events */
  public setRainAmbient(active: boolean): void {
    if (!active || this.muted) {
      if (this.rainSource) {
        try { this.rainSource.stop(); } catch { /* ignore */ }
        this.rainSource.disconnect();
        this.rainSource = null;
      }
      if (this.rainGain) {
        this.rainGain.disconnect();
        this.rainGain = null;
      }
      return;
    }
    if (this.rainSource) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.5;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 950;
    const g = ctx.createGain();
    g.gain.value = 0.055;
    src.connect(flt);
    flt.connect(g);
    g.connect(sfxOutput(ctx));
    src.start();
    this.rainSource = src;
    this.rainGain = g;
  }

  /** Short distinctive musical motif matching the era's vibe (offline) */
  public playEraMotif(year: number): void {
    if (this.muted) return;
    let notes: number[];
    let wave: OscillatorType = 'triangle';
    if (year < 1880) {
      notes = [293.66, 349.23, 440, 392, 440, 587.33]; // Colonial march
    } else if (year < 1950) {
      notes = [329.63, 392, 493.88, 440, 392, 329.63, 493.88]; // Pasacalle motif
    } else if (year === 1996) {
      notes = [261.63, 329.63, 392, 523.25, 392, 329.63]; // Festive cumbia
      wave = 'sine';
    } else if (year >= 2024) {
      notes = [220, 261.63, 329.63, 293.66, 329.63, 440]; // Indie synth
      wave = 'sawtooth';
    } else {
      notes = [349.23, 440, 523.25, 659.25, 587.33]; // Epic Andean/sport
    }
    const vol = wave === 'sawtooth' ? 0.05 : 0.09;
    notes.forEach((n, i) => this.playTone(n, n, 0.19, wave, vol, i * 0.17));
  }

  /** 1.1 Referee pea-whistle trill for Ecuavóley points & Cambio de saque (loud & crisp on mobile speakers) */
  public playRefereeWhistle(): void {
    if (this.muted) return;
    const steps = 8;
    for (let i = 0; i < steps; i++) {
      const f = i % 2 === 0 ? 2450 : 2920;
      this.playTone(f, f * 0.96, 0.065, 'triangle', 0.34, i * 0.048);
      this.playTone(f * 0.5, f * 0.49, 0.065, 'sine', 0.18, i * 0.048);
    }
    this.playNoiseBurst(0.32, 0.11, 0.01);
  }

  /** 1.1 Festive stadium vuvuzela / brass horn fanfare */
  public playStadiumHorn(): void {
    if (this.muted) return;
    const chord = [233.08, 293.66, 349.23, 466.16];
    chord.forEach((f, idx) => {
      this.playTone(f * 0.97, f, 0.52, 'sawtooth', 0.18 - idx * 0.02, 0);
      this.playTone(f, f * 1.01, 0.65, 'triangle', 0.22 - idx * 0.02, 0.52);
    });
  }

  public playBikeBell(): void {
    for (let i = 0; i < 2; i++) {
      this.playTone(2093, 2093, 0.22, 'sine', 0.18, i * 0.14);
      this.playTone(3136, 3120, 0.16, 'triangle', 0.09, i * 0.14);
    }
  }

  public playKartHorn(): void {
    for (let i = 0; i < 2; i++) {
      this.playTone(349.23, 345, 0.18, 'square', 0.1, i * 0.22);
      this.playTone(440, 436, 0.18, 'sawtooth', 0.09, i * 0.22);
    }
  }

  /** 1.1 Colonial Quito bronze church bell chime */
  public playChurchBell(): void {
    if (this.muted) return;
    this.playTone(329.63, 325, 1.25, 'triangle', 0.34, 0);
    this.playTone(659.25, 653, 0.95, 'sine', 0.22, 0);
    this.playTone(987.77, 980, 0.6, 'sine', 0.14, 0.02);
    this.playTone(329.63, 326, 1.1, 'triangle', 0.24, 0.55);
  }
}
