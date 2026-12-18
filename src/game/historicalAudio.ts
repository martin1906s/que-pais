export interface AnthemClipSpec {
  id: string;
  title: string;
  shortLabel: string;
  sourceLabel: string;
}

export interface AudioPlaybackState {
  anthemPlaying: boolean;
  anthemLoading: boolean;
  narrating: boolean;
  narrationLabel: string;
  speechSupported: boolean;
  muted: boolean;
  blockedByAutoplay: boolean;
}

/**
 * Marcha / fanfarria instrumental andina 100% offline (Web Audio API)
 * para no depender de URLs externas ni de conexión a internet en Android.
 */
export const HIMNO_NACIONAL_CLIP: AnthemClipSpec = {
  id: 'marcha_andina',
  title: 'Fanfarria Andina — Tema Instrumental',
  shortLabel: 'Tema Musical',
  sourceLabel: 'Sintetizado local (offline)',
};

type AudioListener = (state: AudioPlaybackState) => void;

class HistoricalAudioController {
  private ctx: AudioContext | null = null;
  private stopTimer: number | null = null;
  private activeNodes: AudioNode[] = [];
  private listeners = new Set<AudioListener>();
  private muted = false;
  private state: AudioPlaybackState = {
    anthemPlaying: false,
    anthemLoading: false,
    narrating: false,
    narrationLabel: '',
    speechSupported:
      typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined',
    muted: false,
    blockedByAutoplay: false,
  };

  public getState(): AudioPlaybackState {
    return this.state;
  }

  public subscribe(listener: AudioListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(partial: Partial<AudioPlaybackState>): void {
    this.state = { ...this.state, ...partial };
    this.listeners.forEach((fn) => fn(this.state));
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.stopAll();
    this.emit({ muted });
  }

  public stopAnthem(): void {
    if (this.stopTimer !== null) {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    for (const node of this.activeNodes) {
      try {
        (node as OscillatorNode).stop?.();
        node.disconnect();
      } catch {
        // Ignore already stopped nodes
      }
    }
    this.activeNodes = [];
    if (this.state.anthemPlaying || this.state.anthemLoading) {
      this.emit({ anthemPlaying: false, anthemLoading: false, blockedByAutoplay: false });
    }
  }

  public stopNarration(): void {
    if (typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined') {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    if (this.state.narrating || this.state.narrationLabel) {
      this.emit({ narrating: false, narrationLabel: '' });
    }
  }

  public stopAll(): void {
    this.stopAnthem();
    this.stopNarration();
  }

  public async playAnthem(): Promise<void> {
    if (typeof window === 'undefined' || this.muted || this.state.anthemPlaying) return;
    this.stopAnthem();

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') await this.ctx.resume();

      const now = this.ctx.currentTime + 0.05;
      const master = this.ctx.createGain();
      master.gain.setValueAtTime(0.14, now);
      master.connect(this.ctx.destination);
      this.activeNodes.push(master);

      // Original uplifting Andean-inspired brass/flute motif (pentatonic D major/E minor)
      const melody: Array<[number, number, number]> = [
        [293.66, 0.0, 0.42], [369.99, 0.45, 0.42], [440.0, 0.9, 0.65], [587.33, 1.6, 0.85],
        [523.25, 2.55, 0.35], [440.0, 2.95, 0.35], [392.0, 3.35, 0.75],
        [369.99, 4.2, 0.42], [440.0, 4.65, 0.42], [493.88, 5.1, 0.65], [587.33, 5.8, 0.95],
        [659.25, 6.85, 0.42], [587.33, 7.3, 0.42], [440.0, 7.75, 1.05],
      ];

      for (const [freq, start, dur] of melody) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + start);
        gain.gain.setValueAtTime(0.0001, now + start);
        gain.gain.linearRampToValueAtTime(0.9, now + start + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
        osc.connect(gain);
        gain.connect(master);
        osc.start(now + start);
        osc.stop(now + start + dur + 0.04);
        this.activeNodes.push(osc, gain);
      }

      this.emit({ anthemPlaying: true, anthemLoading: false, blockedByAutoplay: false });
      this.stopTimer = window.setTimeout(() => this.stopAnthem(), 9200);
    } catch {
      this.emit({ anthemPlaying: false, anthemLoading: false, blockedByAutoplay: true });
    }
  }

  public toggleAnthem(): void {
    if (this.state.anthemPlaying) this.stopAnthem();
    else void this.playAnthem();
  }

  private pickSpanishVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !window.speechSynthesis) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;
    for (const lang of ['es-EC', 'es-419', 'es-CO', 'es-PE', 'es-MX', 'es-US', 'es-ES', 'es']) {
      const match = voices.find((v) => v.lang.toLowerCase().startsWith(lang.toLowerCase()));
      if (match) return match;
    }
    return voices[0] ?? null;
  }

  public speakText(text: string, label = 'Narración'): void {
    if (typeof window === 'undefined' || this.muted || !window.speechSynthesis) return;
    const clean = text.replace(/\s+/g, ' ').trim();
    if (!clean) return;
    this.stopNarration();
    try {
      const utter = new SpeechSynthesisUtterance(clean);
      const voice = this.pickSpanishVoice();
      if (voice) {
        utter.voice = voice;
        utter.lang = voice.lang;
      } else {
        utter.lang = 'es-EC';
      }
      utter.rate = 1.04;
      utter.onstart = () => this.emit({ narrating: true, narrationLabel: label });
      utter.onend = () => this.emit({ narrating: false, narrationLabel: '' });
      utter.onerror = () => this.emit({ narrating: false, narrationLabel: '' });
      this.emit({ narrating: true, narrationLabel: label });
      window.speechSynthesis.speak(utter);
    } catch {
      this.emit({ narrating: false, narrationLabel: '' });
    }
  }

  public toggleNarration(text: string, label = 'Narración'): void {
    if (this.state.narrating && this.state.narrationLabel === label) this.stopNarration();
    else this.speakText(text, label);
  }
}

export const historicalAudio = new HistoricalAudioController();
