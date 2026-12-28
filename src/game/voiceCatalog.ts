import voicesData from '../../content/voices.json';
import type { WorldRegion } from './engine/openWorldLayout';

export type VoiceCategory =
  | 'hello'
  | 'chat'
  | 'bump'
  | 'scare'
  | 'provoke'
  | 'praise'
  | 'seller'
  | 'driver'
  | 'chapa'
  | 'radio';

export interface VoiceLineSpec {
  id: string;
  region?: WorldRegion;
  category: VoiceCategory;
  text: string;
  /** Direction prompt for Gemini TTS so the delivery sounds authentically Ecuadorian. */
  stylePrompt: string;
  /** Gemini TTS prebuilt voice name. */
  voice: 'Puck' | 'Kore' | 'Fenrir' | 'Aoede' | 'Zephyr' | 'Charon' | 'Leda' | 'Orus';
  /** Fallback Web Speech pitch (0.7..1.35) and rate (0.9..1.2). */
  pitch: number;
  rate: number;
}

export const VOICE_CATALOG: readonly VoiceLineSpec[] = voicesData as VoiceLineSpec[];

const BY_ID = new Map<string, VoiceLineSpec>(VOICE_CATALOG.map((v) => [v.id, v]));
const SHUFFLE_BAGS = new Map<string, VoiceLineSpec[]>();
let lastPickedVoiceId = '';

export function getVoiceLineById(id: string): VoiceLineSpec | undefined {
  return BY_ID.get(id);
}

/**
 * Picks a voice line using a per-pool shuffle bag so EVERY clip in a category
 * plays once before any clip repeats, and never repeats the same clip back-to-back.
 */
export function pickVoiceLine(category: VoiceCategory, region?: WorldRegion): VoiceLineSpec {
  const key = `${category}:${region ?? 'any'}`;
  let bag = SHUFFLE_BAGS.get(key);
  if (!bag || bag.length === 0) {
    const regional = region
      ? VOICE_CATALOG.filter((v) => v.category === category && v.region === region)
      : [];
    const source =
      regional.length > 0
        ? regional
        : VOICE_CATALOG.filter((v) => v.category === category);
    if (source.length === 0) return VOICE_CATALOG[0];
    bag = source.slice();
    // Fisher-Yates shuffle
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = bag[i];
      bag[i] = bag[j];
      bag[j] = tmp;
    }
    // Avoid immediate repeat across bag boundaries
    if (bag.length > 1 && bag[bag.length - 1].id === lastPickedVoiceId) {
      const first = bag[0];
      bag[0] = bag[bag.length - 1];
      bag[bag.length - 1] = first;
    }
    SHUFFLE_BAGS.set(key, bag);
  }
  const chosen = bag.pop() ?? VOICE_CATALOG[0];
  lastPickedVoiceId = chosen.id;
  return chosen;
}
