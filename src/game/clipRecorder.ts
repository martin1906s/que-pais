/**
 * Lightweight 15-second gameplay clip recorder using Canvas captureStream + MediaRecorder.
 * Zero external dependencies; saves a ready-to-share .webm clip for TikTok/Reels/WhatsApp.
 */
export interface ClipRecorderState {
  recording: boolean;
  remainingSec: number;
  supported: boolean;
}

type Listener = (state: ClipRecorderState) => void;

const MAX_CLIP_SEC = 15;

class GameplayClipRecorder {
  private recorder: MediaRecorder | null = null;
  private chunks: BlobPart[] = [];
  private timerId: number | null = null;
  private listeners = new Set<Listener>();
  private state: ClipRecorderState = {
    recording: false,
    remainingSec: MAX_CLIP_SEC,
    supported: typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined',
  };

  public getState(): ClipRecorderState {
    return this.state;
  }

  public subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.state);
    return () => this.listeners.delete(fn);
  }

  private emit(patch: Partial<ClipRecorderState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((fn) => fn(this.state));
  }

  public toggle(): boolean {
    if (this.state.recording) {
      this.stop();
      return false;
    }
    return this.start();
  }

  public start(): boolean {
    if (typeof document === 'undefined' || typeof MediaRecorder === 'undefined') return false;
    const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="carondelet-canvas"]');
    if (!canvas || typeof canvas.captureStream !== 'function') return false;

    try {
      const stream = canvas.captureStream(30);
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';
      const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      this.chunks = [];
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) this.chunks.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(this.chunks, { type: mime || 'video/webm' });
        this.chunks = [];
        this.saveClip(blob);
      };
      rec.start(250);
      this.recorder = rec;
      this.emit({ recording: true, remainingSec: MAX_CLIP_SEC });

      let left = MAX_CLIP_SEC;
      this.timerId = window.setInterval(() => {
        left -= 1;
        if (left <= 0) {
          this.stop();
        } else {
          this.emit({ remainingSec: left });
        }
      }, 1000);
      return true;
    } catch {
      return false;
    }
  }

  public stop(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.stop();
      } catch {
        // Ignore
      }
    }
    this.recorder = null;
    this.emit({ recording: false, remainingSec: MAX_CLIP_SEC });
  }

  private saveClip(blob: Blob): void {
    if (blob.size < 128 || typeof document === 'undefined') return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ecuador3d-clip-${Date.now()}.webm`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}

export const clipRecorder = new GameplayClipRecorder();
