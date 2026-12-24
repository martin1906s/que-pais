import type { DrumHit, NoteEvent, TrackScore, VoiceStyle } from './musicScores';

/**
 * Builds a full instrumental arrangement (lead, second voice, guitar, pad, bass and drums) from a
 * song's beat-by-beat chord timeline. Song data for licensed demos lives in the git-ignored
 * src/assets/music/licensed/ folder; this file holds only the arranger.
 */

export interface SongSection {
  /** Beat where this section starts. */
  from: number;
  /** Lead voice for this section; omit for an accompaniment-only passage. */
  lead?: VoiceStyle;
  /** Second voice a third below the lead. */
  duo?: VoiceStyle;
  /** Sustained pad under the section. */
  pad?: boolean;
  drums?: boolean;
  /** 0..1 loudness of the section. */
  energy?: number;
}

export interface SongSpec {
  title: string;
  bpm: number;
  /** Tonic of the key, Spanish name ("Do♯", "Re♭"…), and whether it is minor. */
  key: string;
  minor: boolean;
  /** 'ballad' arpeggiates, 'pop' strums on the off-beats. */
  feel: 'ballad' | 'pop';
  seed: number;
  /** Beat-by-beat timeline in Spanish chord names, e.g. "Do♯ₘ:4 La:2 Si:2" ("𝄽" is a rest). */
  timeline: string;
  sections: SongSection[];
}

const PITCH_NAMES = ['C', 'Cs', 'D', 'Eb', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'Bb', 'B'];
const noteName = (midi: number): string => `${PITCH_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
const SOLFEGE: Record<string, number> = { Do: 0, Re: 2, Mi: 4, Fa: 5, Sol: 7, La: 9, Si: 11 };

function pitchClass(name: string): { pc: number; rest: string } {
  const m = /^(Do|Re|Mi|Fa|Sol|La|Si)([♯♭]?)/.exec(name);
  if (!m) throw new Error(`Unknown chord ${name}`);
  const pc = (SOLFEGE[m[1]] + (m[2] === '♯' ? 1 : m[2] === '♭' ? -1 : 0) + 12) % 12;
  return { pc, rest: name.slice(m[0].length) };
}

interface Chord {
  root: number;
  intervals: number[];
}

function parseChord(name: string): Chord | null {
  if (name.startsWith('𝄽')) return null;
  const { pc, rest } = pitchClass(name);
  const quality: Record<string, number[]> = {
    '': [0, 4, 7],
    'ₘ': [0, 3, 7],
    '⁷': [0, 4, 7, 10],
    'ᵐᵃʲ⁷': [0, 4, 7, 11],
    'ₘ⁷': [0, 3, 7, 10],
  };
  return { root: pc, intervals: quality[rest] ?? [0, 4, 7] };
}

/** Small deterministic PRNG so the same progression always gets the same melody. */
function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 10000) / 10000;
  };
}

const hash = (text: string): number => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
};

const RHYTHMS: Record<number, number[][]> = {
  1: [[1], [0.5, 0.5]],
  2: [[1, 1], [0.5, 0.5, 1], [1.5, 0.5], [0.5, 1, 0.5]],
  3: [[1, 0.5, 1.5], [2, 1], [0.5, 0.5, 2]],
  4: [[1, 0.5, 0.5, 2], [0.5, 0.5, 1, 2], [1.5, 0.5, 1, 1], [2, 1, 1], [1, 1, 2]],
};

/** Chord tones in [lo, hi], ascending. */
function tonesIn(chord: Chord, lo: number, hi: number): number[] {
  const out: number[] = [];
  for (let m = lo; m <= hi; m++) if (chord.intervals.some((i) => (chord.root + i) % 12 === m % 12)) out.push(m);
  return out;
}

function voicing(chord: Chord): string[] {
  // Close voicing around G3–A4 so guitar and pad sit under the lead.
  return chord.intervals.map((i) => {
    let m = 55 + ((chord.root + i - 55) % 12 + 12) % 12;
    if (m > 67) m -= 12;
    return noteName(m);
  });
}

export function buildSongScore(song: SongSpec): TrackScore {
  const tonic = pitchClass(song.key).pc;
  const scale = (song.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).map((s) => (tonic + s) % 12);
  const inScale = (m: number) => scale.includes(((m % 12) + 12) % 12);
  const score: TrackScore = {
    bpm: song.bpm,
    totalBeats: 0,
    leadStyle: 'requinto',
    melody: [],
    harmony: [],
    chords: [],
    bass: [],
    drums: [],
  };
  const melody: NoteEvent[] = score.melody;
  const drums: DrumHit[] = score.drums;
  let at = 0;

  const sectionAt = (beat: number): SongSection =>
    song.sections.reduce((cur, s) => (s.from <= beat ? s : cur), song.sections[0]);
  {
    const events = song.timeline
      .trim()
      .split(/\s+/)
      .map((tok) => {
        const i = tok.lastIndexOf(':');
        return { name: tok.slice(0, i), beats: Number(tok.slice(i + 1)) };
      });
    events.forEach((ev, idx) => {
      const chord = parseChord(ev.name);
      const start = at;
      at += ev.beats;
      if (!chord) return;
      const section = sectionAt(start);
      const energy = section.energy ?? 0.7;
      const prev = events[idx - 1]?.name ?? '';
      const next = events[idx + 1]?.name ?? '';

      // Accompaniment
      const tones = voicing(chord);
      const bassRoot = 36 + ((chord.root - 36) % 12 + 12) % 12;
      const bassFifth = bassRoot + 7 > 50 ? bassRoot - 5 : bassRoot + 7;
      for (let b = 0; b < ev.beats; b += 2) {
        const len = Math.min(2, ev.beats - b);
        score.bass.push([noteName(bassRoot), start + b, len * 0.9, 0.9 * energy + 0.1]);
        if (len === 2 && song.feel === 'pop') score.bass.push([noteName(bassFifth), start + b + 1.5, 0.45, 0.7 * energy]);
      }
      if (song.feel === 'ballad') {
        // Fingerpicked guitar: root-fifth-tone arpeggio in eighths
        const arp = [tones[0], tones[1], tones[2], tones[1]];
        for (let e = 0; e < ev.beats * 2; e++) score.chords.push([[arp[e % arp.length]], start + e * 0.5, 0.9, 'guitar']);
      } else {
        for (let b = 0; b < ev.beats; b++) score.chords.push([tones, start + b + 0.5, 0.35, 'guitar']);
      }
      if (section.pad) score.chords.push([tones, start, ev.beats, 'pad']);
      if (section.drums !== false) {
        for (let b = 0; b < ev.beats; b++) {
          const beatInBar = (start + b) % 4;
          if (beatInBar === 0) drums.push(['kick', start + b, 0.8 * energy]);
          if (beatInBar === 2) drums.push(['kick', start + b + (song.feel === 'pop' ? 0.5 : 0), 0.6 * energy]);
          if (beatInBar === 1 || beatInBar === 3) drums.push([song.feel === 'ballad' ? 'slap' : 'snare', start + b, 0.7 * energy]);
          drums.push(['shaker', start + b + 0.5, 0.35 * energy]);
        }
      }

      // Lead: the same progression always draws the same phrase, so verses and choruses recur.
      if (!section.lead) return;
      const rand = rng(hash(`${song.seed}|${prev}>${ev.name}>${next}|${ev.beats}`));
      const chunks: number[] = [];
      let left = ev.beats;
      if (left >= 12) {
        // Long held chord: instrumental breath, one sustained chord tone then rest.
        const held = tonesIn(chord, 64, 76);
        melody.push([noteName(held[Math.floor(rand() * held.length)]), start, 3, 0.7 * energy + 0.2, section.lead]);
        return;
      }
      while (left > 0) {
        const c = Math.min(4, left);
        chunks.push(c);
        left -= c;
      }
      let cursor = start;
      const pool = tonesIn(chord, 62, 79);
      let pitch = pool[Math.floor(rand() * pool.length)];
      chunks.forEach((len, ci) => {
        const rhythm = RHYTHMS[len][Math.floor(rand() * RHYTHMS[len].length)];
        rhythm.forEach((dur, ni) => {
          const last = ci === chunks.length - 1 && ni === rhythm.length - 1;
          if (ni > 0) {
            // Step through the scale, landing on a chord tone at phrase ends.
            const dir = pitch > 74 ? -1 : pitch < 66 ? 1 : rand() < 0.5 ? -1 : 1;
            let p = pitch + dir;
            while (!inScale(p)) p += dir;
            if (rand() < 0.35) {
              p += dir;
              while (!inScale(p)) p += dir;
            }
            if (last) {
              const near = tonesIn(chord, p - 4, p + 4);
              p = near.reduce((best, t) => (Math.abs(t - p) < Math.abs(best - p) ? t : best), near[0] ?? p);
            }
            pitch = p;
          }
          const vel = (ni === 0 ? 0.95 : 0.82) * (0.75 + 0.25 * energy);
          melody.push([noteName(pitch), cursor, last ? dur * 0.95 : dur * 0.9, vel, section.lead]);
          if (section.duo) {
            let below = pitch - 3;
            while (!tonesIn(chord, below, below).length && below > pitch - 6) below -= 1;
            score.harmony!.push([noteName(below), cursor, dur * 0.9, 0.42, section.duo]);
          }
          cursor += dur;
        });
      });
    });
  }
  score.totalBeats = at;
  score.leadStyle = song.sections.find((s) => s.lead)?.lead ?? 'requinto';
  return score;
}
