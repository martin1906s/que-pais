export interface AnthemClipSpec {
  id: string;
  title: string;
  shortLabel: string;
  sourceLabel: string;
  url: string;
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
 * Único audio de archivo conservado: Himno Nacional del Ecuador (Wikimedia Commons).
 * Todas las narraciones educativas, diálogos y reflexiones usan voz narrada en español.
 */
export const HIMNO_NACIONAL_CLIP: AnthemClipSpec = {
  id: 'himno_nacional_ecuador',
  title: 'Salve, Oh Patria — Himno Nacional del Ecuador',
  shortLabel: 'Himno Nacional',
  sourceLabel: 'Wikimedia Commons · Grabación Orquestal',
  url: 'https://upload.wikimedia.org/wikipedia/commons/6/6e/Anthem_of_Ecuador.ogg',
};

type AudioListener = (state: AudioPlaybackState) => void;

class HistoricalAudioController {
  private anthemEl: HTMLAudioElement | null = null;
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
    if (this.anthemEl) {
      this.anthemEl.muted = muted;
    }
    if (muted) {
      this.stopAll();
    }
    this.emit({ muted });
  }

  public stopAnthem(): void {
    if (this.anthemEl) {
      this.anthemEl.pause();
      this.anthemEl.removeAttribute('src');
      this.anthemEl.load();
      this.anthemEl = null;
    }
    if (this.state.anthemPlaying || this.state.anthemLoading) {
      this.emit({
        anthemPlaying: false,
        anthemLoading: false,
        blockedByAutoplay: false,
      });
    }
  }

  public stopNarration(): void {
    if (typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined') {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speech cancellation edge cases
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
    if (typeof window === 'undefined' || this.muted) return;
    if (this.state.anthemPlaying) return;

    this.stopAnthem();
    this.emit({ anthemLoading: true, blockedByAutoplay: false });

    // IMPORTANT: Do NOT set crossOrigin on Wikimedia audio to avoid CORS blocks
    const el = new Audio();
    el.preload = 'metadata';
    el.volume = 0.55;
    el.muted = this.muted;
    el.src = HIMNO_NACIONAL_CLIP.url;
    this.anthemEl = el;

    el.addEventListener(
      'ended',
      () => {
        if (this.anthemEl === el) {
          this.stopAnthem();
        }
      },
      { once: true },
    );

    el.addEventListener(
      'error',
      () => {
        if (this.anthemEl === el) {
          this.emit({ anthemPlaying: false, anthemLoading: false, blockedByAutoplay: false });
        }
      },
      { once: true },
    );

    try {
      await el.play();
      if (this.anthemEl === el) {
        this.emit({ anthemPlaying: true, anthemLoading: false, blockedByAutoplay: false });
      }
    } catch {
      if (this.anthemEl === el) {
        this.emit({ anthemPlaying: false, anthemLoading: false, blockedByAutoplay: true });
      }
    }
  }

  public toggleAnthem(): void {
    if (this.state.anthemPlaying || this.state.anthemLoading) {
      this.stopAnthem();
    } else {
      void this.playAnthem();
    }
  }

  private pickSpanishVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !window.speechSynthesis) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;
    const priority = ['es-EC', 'es-419', 'es-CO', 'es-PE', 'es-MX', 'es-US', 'es-ES', 'es'];
    for (const lang of priority) {
      const match = voices.find((v) => v.lang.toLowerCase().startsWith(lang.toLowerCase()));
      if (match) return match;
    }
    return voices[0] ?? null;
  }

  public speakText(text: string, label = 'Narración histórica'): void {
    if (typeof window === 'undefined' || this.muted) return;
    if (typeof window.speechSynthesis === 'undefined') return;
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
      utter.rate = 1.02;
      utter.pitch = 1.0;
      utter.volume = 0.95;

      utter.onstart = () => {
        this.emit({ narrating: true, narrationLabel: label });
      };
      utter.onend = () => {
        this.emit({ narrating: false, narrationLabel: '' });
      };
      utter.onerror = () => {
        this.emit({ narrating: false, narrationLabel: '' });
      };

      // Lower anthem volume gently if playing simultaneously so voice stays clear
      if (this.anthemEl) {
        this.anthemEl.volume = 0.22;
      }

      this.emit({ narrating: true, narrationLabel: label });
      window.speechSynthesis.speak(utter);
    } catch {
      this.emit({ narrating: false, narrationLabel: '' });
    }
  }

  public toggleNarration(text: string, label = 'Narración histórica'): void {
    if (this.state.narrating && this.state.narrationLabel === label) {
      this.stopNarration();
      if (this.anthemEl) {
        this.anthemEl.volume = 0.55;
      }
    } else {
      this.speakText(text, label);
    }
  }
}

export const historicalAudio = new HistoricalAudioController();
