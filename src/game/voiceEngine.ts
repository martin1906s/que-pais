import { GoogleGenAI } from '@google/genai';
import { getVoiceLineById, pickVoiceLine, type VoiceCategory, type VoiceLineSpec } from './voiceCatalog';
import type { WorldRegion } from './engine/openWorldLayout';

export interface SpatialPos {
  x: number;
  z: number;
}

const MAX_HEAR_DISTANCE = 28;
const PCM_SAMPLE_RATE = 24000;

/**
 * Decode 16-bit signed little-endian PCM (24 kHz mono, Gemini TTS default)
 * into a Web Audio AudioBuffer.
 */
export function pcm16ToAudioBuffer(ctx: AudioContext, bytes: Uint8Array, sampleRate = PCM_SAMPLE_RATE): AudioBuffer {
  const samples = Math.floor(bytes.byteLength / 2);
  const buffer = ctx.createBuffer(1, Math.max(1, samples), sampleRate);
  const channel = buffer.getChannelData(0);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 0; i < samples; i++) {
    channel[i] = view.getInt16(i * 2, true) / 32768;
  }
  return buffer;
}

/**
 * Compute stereo pan (-1 left .. +1 right) and distance gain (0..1)
 * relative to the player/camera position and yaw.
 */
export function computeSpatialMix(
  source: SpatialPos | null,
  listener: SpatialPos | null,
  listenerYaw: number,
  maxDistance = MAX_HEAR_DISTANCE,
): { pan: number; gain: number } {
  if (!source || !listener) return { pan: 0, gain: 1 };
  const dx = source.x - listener.x;
  const dz = source.z - listener.z;
  const dist = Math.hypot(dx, dz);
  if (dist >= maxDistance) return { pan: 0, gain: 0 };
  const gain = Math.pow(Math.max(0, 1 - dist / maxDistance), 1.4);
  if (dist < 0.25) return { pan: 0, gain };
  // Right vector for Three.js yaw where forward is (sin(yaw), cos(yaw))
  const rightX = Math.cos(listenerYaw);
  const rightZ = -Math.sin(listenerYaw);
  const pan = Math.max(-0.92, Math.min(0.92, (dx * rightX + dz * rightZ) / dist));
  return { pan, gain };
}

class StreetVoiceEngine {
  private ctx: AudioContext | null = null;
  private cache = new Map<string, AudioBuffer>();
  private missingStatic = new Set<string>();
  private inFlight = new Map<string, Promise<AudioBuffer | null>>();
  private muted = false;
  private lastSpokeAt = 0;
  private activeSource: AudioBufferSourceNode | null = null;
  private genai: GoogleGenAI | null = null;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.stopAll();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public stopAll(): void {
    if (this.activeSource) {
      try {
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
      this.activeSource = null;
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getGeminiClient(): GoogleGenAI | null {
    if (this.genai) return this.genai;
    const key =
      (typeof import.meta !== 'undefined' &&
        (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_GEMINI_API_KEY) ||
      '';
    if (!key) return null;
    this.genai = new GoogleGenAI({ apiKey: key });
    return this.genai;
  }

  private async loadBuffer(spec: VoiceLineSpec, ctx: AudioContext): Promise<AudioBuffer | null> {
    const cached = this.cache.get(spec.id);
    if (cached) return cached;

    const existing = this.inFlight.get(spec.id);
    if (existing) return existing;

    const job = (async (): Promise<AudioBuffer | null> => {
      // 1) Try pre-generated static Gemini TTS clip from /audio/voices/<id>.wav
      if (!this.missingStatic.has(spec.id) && typeof fetch === 'function') {
        try {
          const res = await fetch(`./audio/voices/${spec.id}.wav`);
          const contentType = res.headers.get('content-type') ?? '';
          if (res.ok && !contentType.includes('text/html')) {
            const arr = await res.arrayBuffer();
            if (arr.byteLength > 64) {
              const decoded = await ctx.decodeAudioData(arr.slice(0));
              this.cache.set(spec.id, decoded);
              return decoded;
            }
          }
          this.missingStatic.add(spec.id);
        } catch {
          this.missingStatic.add(spec.id);
        }
      }

      // 2) Optional runtime Gemini TTS generation (cached in memory per session)
      const ai = this.getGeminiClient();
      if (ai) {
        try {
          const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-preview-tts',
            contents: [
              {
                role: 'user',
                parts: [{ text: `${spec.stylePrompt}: ${spec.text}` }],
              },
            ],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: spec.voice },
                },
              },
            },
          });
          const part = response.candidates?.[0]?.content?.parts?.find(
            (p) => p.inlineData?.data,
          );
          const b64 = part?.inlineData?.data;
          if (b64) {
            const bin = atob(b64);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            const mime = part?.inlineData?.mimeType ?? '';
            const buf = mime.includes('pcm') || mime.includes('L16') || !mime.includes('wav')
              ? pcm16ToAudioBuffer(ctx, bytes, PCM_SAMPLE_RATE)
              : await ctx.decodeAudioData(bytes.buffer.slice(0));
            this.cache.set(spec.id, buf);
            return buf;
          }
        } catch {
          // Fall back silently to Web Speech
        }
      }
      return null;
    })();

    this.inFlight.set(spec.id, job);
    try {
      return await job;
    } finally {
      this.inFlight.delete(spec.id);
    }
  }

  private playBufferSpatial(ctx: AudioContext, buf: AudioBuffer, pan: number, gain: number): void {
    if (this.activeSource) {
      try {
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Ignore
      }
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gainNode = ctx.createGain();
    gainNode.gain.value = Math.max(0.05, Math.min(1, gain * 0.92));

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      src.connect(panner);
      panner.connect(gainNode);
    } else {
      src.connect(gainNode);
    }
    gainNode.connect(ctx.destination);
    src.onended = () => {
      if (this.activeSource === src) this.activeSource = null;
    };
    this.activeSource = src;
    src.start();
  }

  private speakFallbackSpeech(text: string, pitch: number, rate: number, gain: number, interrupt = false): void {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    try {
      if (interrupt) {
        window.speechSynthesis.cancel();
      } else if (window.speechSynthesis.speaking) {
        return;
      }
      const utter = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const match =
        ['es-EC', 'es-419', 'es-CO', 'es-PE', 'es-MX', 'es-US', 'es'].reduce<SpeechSynthesisVoice | null>(
          (found, tag) =>
            found ?? voices.find((v) => v.lang.toLowerCase().startsWith(tag.toLowerCase())) ?? null,
          null,
        );
      if (match) {
        utter.voice = match;
        utter.lang = match.lang;
      } else {
        utter.lang = 'es-EC';
      }
      utter.pitch = pitch;
      utter.rate = rate;
      utter.volume = Math.max(0.35, Math.min(1, gain));
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis errors on unsupported platforms
    }
  }

  /**
   * Play a street voice bark by category + optional region, with 3D spatial falloff.
   */
  public speakCategory(
    category: VoiceCategory,
    region?: WorldRegion,
    sourcePos: SpatialPos | null = null,
    listenerPos: SpatialPos | null = null,
    listenerYaw = 0,
    minGapMs = 1500,
    customText?: string,
  ): VoiceLineSpec | null {
    if (this.muted) return null;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastSpokeAt < minGapMs) return null;

    const { pan, gain } = computeSpatialMix(sourcePos, listenerPos, listenerYaw);
    if (gain <= 0.04) return null;

    const spec = pickVoiceLine(category, region);
    this.lastSpokeAt = now;
    void this.dispatchSpec(spec, customText ?? spec.text, pan, gain, minGapMs <= 900);
    return spec;
  }

  public speakById(
    id: string,
    sourcePos: SpatialPos | null = null,
    listenerPos: SpatialPos | null = null,
    listenerYaw = 0,
    minGapMs = 900,
  ): boolean {
    if (this.muted) return false;
    const spec = getVoiceLineById(id);
    if (!spec) return false;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastSpokeAt < minGapMs) return false;
    const { pan, gain } = computeSpatialMix(sourcePos, listenerPos, listenerYaw);
    if (gain <= 0.04) return false;
    this.lastSpokeAt = now;
    void this.dispatchSpec(spec, spec.text, pan, gain, true);
    return true;
  }

  private async dispatchSpec(
    spec: VoiceLineSpec,
    fallbackText: string,
    pan: number,
    gain: number,
    interrupt = false,
  ): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx) {
      const buf = await this.loadBuffer(spec, ctx);
      if (buf && !this.muted) {
        this.playBufferSpatial(ctx, buf, pan, gain);
        return;
      }
    }
    if (!this.muted) {
      this.speakFallbackSpeech(fallbackText, spec.pitch, spec.rate, gain, interrupt);
    }
  }
}

export const streetVoiceEngine = new StreetVoiceEngine();
