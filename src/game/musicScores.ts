import { getRegionalClimate } from './rules';
import type { EraDefinition } from './types';

export type EcuadorTrackId =
  | 'himno_nacional'
  | 'alma_en_los_labios'
  | 'danzante_barro'
  | 'diablada_pillaro'
  | 'pasillo_guayas'
  | 'sanjuanito_plaza'
  | 'albazo_chasqui'
  | 'yaravi_memoria'
  | 'marimba_esmeraldas';

export type VoiceStyle =
  | 'brass'
  | 'strings'
  | 'violin'
  | 'requinto'
  | 'guitar'
  | 'quena'
  | 'rondador'
  | 'pingullo'
  | 'charango'
  | 'marimba'
  | 'pad'
  | 'bass';

export type NoteEvent = [string, number, number, number?, VoiceStyle?];
export type ChordEvent = [string[], number, number, VoiceStyle?];
export type DrumHit = ['kick' | 'snare' | 'timpani' | 'cymbal' | 'bombo' | 'slap' | 'shaker', number, number?];

export interface TrackScore {
  bpm: number;
  totalBeats: number;
  leadStyle: VoiceStyle;
  harmonyStyle?: VoiceStyle;
  chordStyle?: VoiceStyle;
  melody: NoteEvent[];
  harmony?: NoteEvent[];
  chords: ChordEvent[];
  bass: NoteEvent[];
  drums: DrumHit[];
}

const PITCH_NAMES = ['C', 'Cs', 'D', 'Eb', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'Bb', 'B'];

const noteName = (midi: number): string => `${PITCH_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;

export const NOTE_FREQUENCIES: Record<string, number> = Object.fromEntries(
  Array.from({ length: 72 }, (_, i) => {
    const midi = i + 24;
    return [noteName(midi), 440 * Math.pow(2, (midi - 69) / 12)];
  }),
);

const noteMidi = (name: string): number => {
  const octave = Number(name.slice(-1));
  return (octave + 1) * 12 + PITCH_NAMES.indexOf(name.slice(0, -1));
};

export interface ScorePass {
  lead?: VoiceStyle;
  duo?: boolean;
  drums?: boolean;
}

export function extendScore(score: TrackScore, passes: ScorePass[]): TrackScore {
  const full: TrackScore = {
    ...score,
    totalBeats: score.totalBeats * passes.length,
    melody: [],
    harmony: [],
    chords: [],
    bass: [],
    drums: [],
  };
  passes.forEach(({ lead, duo = true, drums = true }, pass) => {
    const offset = pass * score.totalBeats;
    for (const [note, beat, dur, vel] of score.melody) full.melody.push([note, beat + offset, dur, vel, lead]);
    if (duo) {
      for (const [note, beat, dur, vel] of score.harmony ?? []) full.harmony!.push([note, beat + offset, dur, vel]);
    }
    for (const [chord, beat, dur, style] of score.chords) full.chords.push([chord, beat + offset, dur, style]);
    for (const [note, beat, dur, vel] of score.bass) full.bass.push([note, beat + offset, dur, vel]);
    if (drums) {
      for (const [kind, beat, vel] of score.drums) full.drums.push([kind, beat + offset, vel]);
    }
  });
  return full;
}

interface Harmony {
  tones: string[];
  root: string;
  fifth: string;
}

const HARMONIES: Record<string, Harmony> = {
  Am: { tones: ['A3', 'C4', 'E4'], root: 'A2', fifth: 'E2' },
  A7: { tones: ['G3', 'Cs4', 'E4'], root: 'A2', fifth: 'E2' },
  B7: { tones: ['Fs3', 'A3', 'Eb4'], root: 'B2', fifth: 'Fs2' },
  Bb: { tones: ['Bb3', 'D4', 'F4'], root: 'Bb2', fifth: 'F2' },
  C: { tones: ['G3', 'C4', 'E4'], root: 'C3', fifth: 'G2' },
  D: { tones: ['Fs3', 'A3', 'D4'], root: 'D3', fifth: 'A2' },
  Dm: { tones: ['A3', 'D4', 'F4'], root: 'D3', fifth: 'A2' },
  E7: { tones: ['Gs3', 'D4', 'E4'], root: 'E2', fifth: 'B2' },
  Em: { tones: ['G3', 'B3', 'E4'], root: 'E2', fifth: 'B2' },
  F: { tones: ['A3', 'C4', 'F4'], root: 'F2', fifth: 'C3' },
  G: { tones: ['G3', 'B3', 'D4'], root: 'G2', fifth: 'D3' },
  Gm: { tones: ['G3', 'Bb3', 'D4'], root: 'G2', fifth: 'D3' },
};

interface BarPattern {
  beats: number;
  bass: Array<['root' | 'fifth', number, number, number]>;
  strums: Array<[number, number, VoiceStyle]>;
  drums: Array<[DrumHit[0], number, number]>;
}

interface Section {
  chords: string;
  bars: string[];
}

interface FormPart {
  section: Section;
  lead: VoiceStyle;
  duo?: VoiceStyle;
  pad?: VoiceStyle;
  drums?: boolean;
}

function composeScore(bpm: number, pattern: BarPattern, form: FormPart[]): TrackScore {
  const score: TrackScore = {
    bpm,
    totalBeats: 0,
    leadStyle: form[0].lead,
    melody: [],
    harmony: [],
    chords: [],
    bass: [],
    drums: [],
  };
  for (const { section, lead, duo, pad, drums = true } of form) {
    section.chords.split(' ').forEach((name, bar) => {
      const at = score.totalBeats;
      const { tones, root, fifth } = HARMONIES[name];
      let cursor = 0;
      for (const token of section.bars[bar].split(' ')) {
        const [note, length] = token.split('/');
        const dur = Number(length);
        if (note !== 'r') {
          const accent = cursor === 0 ? 0.96 : 0.86;
          score.melody.push([note, at + cursor, dur, accent, lead]);
          if (duo) {
            const top = noteMidi(note) - 3;
            const chordClasses = tones.map((tone) => noteMidi(tone) % 12);
            let below = top;
            while (!chordClasses.includes(below % 12)) below -= 1;
            score.harmony!.push([noteName(below), at + cursor, dur, 0.46, duo]);
          }
        }
        cursor += dur;
      }
      for (const [degree, beat, dur, vel] of pattern.bass) {
        score.bass.push([degree === 'root' ? root : fifth, at + beat, dur, vel]);
      }
      for (const [beat, dur, style] of pattern.strums) score.chords.push([tones, at + beat, dur, style]);
      if (pad) score.chords.push([tones, at, pattern.beats, pad]);
      if (drums) {
        for (const [kind, beat, vel] of pattern.drums) score.drums.push([kind, at + beat, vel]);
      }
      score.totalBeats += pattern.beats;
    });
  }
  return score;
}

const PASILLO: BarPattern = {
  beats: 3,
  bass: [
    ['root', 0, 0.5, 0.95],
    ['fifth', 2, 0.8, 0.82],
  ],
  strums: [
    [0.5, 0.35, 'guitar'],
    [1.5, 0.35, 'guitar'],
    [2, 0.7, 'guitar'],
  ],
  drums: [],
};

const SANJUANITO: BarPattern = {
  beats: 2,
  bass: [
    ['root', 0, 0.7, 0.92],
    ['fifth', 1, 0.7, 0.8],
  ],
  strums: [
    [0, 0.25, 'charango'],
    [0.5, 0.2, 'charango'],
    [0.75, 0.2, 'charango'],
    [1, 0.25, 'charango'],
    [1.5, 0.3, 'charango'],
  ],
  drums: [
    ['bombo', 0, 0.9],
    ['shaker', 0.5, 0.4],
    ['bombo', 0.75, 0.55],
    ['bombo', 1, 0.82],
    ['shaker', 1.5, 0.45],
  ],
};

const ALBAZO: BarPattern = {
  beats: 3,
  bass: [
    ['root', 0, 0.9, 0.95],
    ['fifth', 1.5, 0.9, 0.85],
  ],
  strums: [
    [0, 0.35, 'guitar'],
    [0.5, 0.8, 'charango'],
    [1.5, 0.8, 'guitar'],
    [2.5, 0.35, 'charango'],
  ],
  drums: [
    ['bombo', 0, 0.95],
    ['slap', 0.5, 0.55],
    ['shaker', 1, 0.45],
    ['bombo', 1.5, 0.8],
    ['slap', 2.5, 0.65],
  ],
};

const YARAVI: BarPattern = {
  beats: 3,
  bass: [['root', 0, 2.6, 0.7]],
  strums: [
    [0.5, 0.5, 'guitar'],
    [1.5, 0.5, 'guitar'],
    [2.5, 0.5, 'guitar'],
  ],
  drums: [['bombo', 0, 0.4]],
};

const MARIMBA_NEGRA: BarPattern = {
  beats: 3,
  bass: [
    ['root', 0, 0.8, 0.95],
    ['fifth', 1, 0.8, 0.82],
    ['root', 2, 0.8, 0.88],
  ],
  strums: [
    [0.5, 0.45, 'marimba'],
    [1.5, 0.45, 'marimba'],
    [2.5, 0.45, 'marimba'],
  ],
  drums: [
    ['bombo', 0, 0.9],
    ['shaker', 0, 0.45],
    ['shaker', 0.5, 0.35],
    ['slap', 1, 0.75],
    ['shaker', 1, 0.45],
    ['bombo', 1.5, 0.8],
    ['slap', 2, 0.6],
    ['shaker', 2, 0.45],
    ['slap', 2.5, 0.7],
  ],
};

const PASILLO_A: Section = {
  chords: 'Dm Dm Gm A7 Dm C F A7',
  bars: [
    'A4/0.5 D5/0.5 F5/1 E5/0.5 D5/0.5',
    'F5/1.5 E5/0.5 D5/1',
    'G5/0.5 G5/0.5 Bb5/1 A5/0.5 G5/0.5',
    'E5/2 r/1',
    'A4/0.5 D5/0.5 F5/1 G5/0.5 A5/0.5',
    'G5/1.5 F5/0.5 E5/1',
    'F5/0.5 A5/0.5 C6/1 Bb5/0.5 A5/0.5',
    'A5/1 G5/0.5 E5/0.5 Cs5/1',
  ],
};

const PASILLO_B: Section = {
  chords: 'F C Gm Dm Bb F A7 Dm',
  bars: [
    'C5/0.5 F5/0.5 A5/1.5 G5/0.5',
    'E5/0.5 G5/0.5 C6/1 G5/1',
    'Bb5/1 A5/0.5 G5/0.5 D5/1',
    'F5/2 E5/0.5 D5/0.5',
    'D5/0.5 F5/0.5 Bb5/1 A5/0.5 G5/0.5',
    'A5/1.5 F5/0.5 C5/1',
    'E5/0.5 G5/0.5 A5/0.5 G5/0.5 E5/0.5 Cs5/0.5',
    'D5/2.5 r/0.5',
  ],
};

const SANJUANITO_A: Section = {
  chords: 'Am Am C Am C G Em Am',
  bars: [
    'A4/0.25 C5/0.5 A4/0.25 E5/0.5 E5/0.5',
    'D5/0.25 E5/0.5 D5/0.25 C5/0.5 A4/0.5',
    'C5/0.25 E5/0.5 G5/0.25 G5/0.5 E5/0.5',
    'D5/0.25 C5/0.5 D5/0.25 E5/1',
    'E5/0.25 G5/0.5 E5/0.25 A5/0.5 G5/0.5',
    'D5/0.25 G5/0.5 D5/0.25 E5/0.5 D5/0.5',
    'E5/0.25 B4/0.5 D5/0.25 E5/0.5 D5/0.5',
    'C5/0.25 A4/0.5 C5/0.25 A4/1',
  ],
};

const SANJUANITO_B: Section = {
  chords: 'C C G Am C Em Em Am',
  bars: [
    'G5/0.5 G5/0.25 A5/0.25 G5/0.5 E5/0.5',
    'G5/0.25 A5/0.5 C6/0.25 A5/0.5 G5/0.5',
    'D5/0.5 G5/0.5 B5/0.5 A5/0.25 G5/0.25',
    'A5/0.25 E5/0.5 E5/0.25 A5/1',
    'C6/0.25 A5/0.5 G5/0.25 E5/0.5 G5/0.5',
    'E5/0.25 G5/0.5 E5/0.25 B4/1',
    'D5/0.25 E5/0.5 G5/0.25 E5/0.5 D5/0.5',
    'C5/0.25 A4/0.5 C5/0.25 A4/1',
  ],
};

const ALBAZO_A: Section = {
  chords: 'Em Em G B7 Em C B7 Em',
  bars: [
    'B4/0.5 E5/1 E5/0.5 G5/0.5 Fs5/0.5',
    'E5/0.5 G5/1 B5/1 G5/0.5',
    'D5/0.5 G5/1 B5/0.5 A5/0.5 G5/0.5',
    'Fs5/0.5 A5/1 Fs5/1.5',
    'B4/0.5 E5/1 G5/0.5 B5/0.5 B5/0.5',
    'C6/0.5 B5/1 G5/1 E5/0.5',
    'Fs5/0.5 A5/0.5 G5/0.5 Fs5/0.5 Eb5/1',
    'E5/1.5 E5/0.5 r/1',
  ],
};

const ALBAZO_B: Section = {
  chords: 'C G D Em Am Em B7 Em',
  bars: [
    'G5/0.5 C6/1 C6/0.5 B5/0.5 G5/0.5',
    'B5/0.5 D6/1 B5/1 G5/0.5',
    'A5/0.5 Fs5/1 D5/0.5 Fs5/0.5 A5/0.5',
    'G5/1 B5/0.5 E5/1.5',
    'A5/0.5 C6/1 A5/0.5 G5/0.5 E5/0.5',
    'B5/0.5 G5/1 E5/1 G5/0.5',
    'Fs5/0.5 B5/0.5 A5/0.5 Fs5/0.5 Eb5/0.5 Fs5/0.5',
    'E5/2 r/1',
  ],
};

const YARAVI_A: Section = {
  chords: 'Am Am Dm Am C G E7 Am',
  bars: [
    'E5/2 A5/1',
    'G5/0.5 E5/2.5',
    'F5/1.5 E5/0.5 D5/1',
    'E5/2.5 r/0.5',
    'G5/1.5 E5/0.5 C5/1',
    'D5/1 G5/1 D5/1',
    'E5/1 D5/0.5 B4/0.5 Gs4/1',
    'A4/2.5 r/0.5',
  ],
};

const YARAVI_B: Section = {
  chords: 'F C Dm Am F Dm E7 Am',
  bars: [
    'A5/2 C6/1',
    'G5/2.5 E5/0.5',
    'F5/1 A5/1 D5/1',
    'E5/2 C5/1',
    'C5/1 F5/1 A5/1',
    'A5/1.5 F5/0.5 D5/1',
    'B4/1 D5/1 Gs4/1',
    'A4/2.5 r/0.5',
  ],
};

const MARIMBA_A: Section = {
  chords: 'Dm Dm A7 Dm Dm Gm A7 Dm',
  bars: [
    'D5/0.5 F5/0.5 A5/0.5 A5/0.5 F5/0.5 D5/0.5',
    'A5/0.5 r/0.5 A5/0.5 G5/0.5 F5/0.5 D5/0.5',
    'E5/0.5 G5/0.5 A5/0.5 G5/0.5 E5/0.5 Cs5/0.5',
    'D5/1 F5/0.5 D5/1 r/0.5',
    'F5/0.5 A5/0.5 D6/0.5 D6/0.5 A5/0.5 F5/0.5',
    'G5/0.5 Bb5/0.5 D6/0.5 Bb5/0.5 A5/0.5 G5/0.5',
    'A5/0.5 G5/0.5 E5/0.5 Cs5/0.5 E5/0.5 G5/0.5',
    'F5/0.5 E5/0.5 D5/1 r/1',
  ],
};

const MARIMBA_B: Section = {
  chords: 'F C Gm Dm F C A7 Dm',
  bars: [
    'A5/1 C6/0.5 A5/1 r/0.5',
    'G5/1 E5/0.5 C5/1 r/0.5',
    'Bb5/1 D6/0.5 Bb5/1 r/0.5',
    'A5/1 F5/0.5 D5/1 r/0.5',
    'C6/0.5 A5/0.5 F5/0.5 A5/0.5 C6/0.5 A5/0.5',
    'G5/0.5 E5/0.5 C5/0.5 E5/0.5 G5/0.5 E5/0.5',
    'E5/0.5 A5/0.5 G5/0.5 E5/0.5 Cs5/0.5 E5/0.5',
    'D5/1.5 D5/0.5 r/1',
  ],
};

export const SCORE_PASILLO_GUAYAS = composeScore(96, PASILLO, [
  { section: PASILLO_A, lead: 'requinto' },
  { section: PASILLO_A, lead: 'requinto', duo: 'requinto' },
  { section: PASILLO_B, lead: 'violin', pad: 'pad' },
  { section: PASILLO_B, lead: 'violin', duo: 'requinto' },
  { section: PASILLO_A, lead: 'requinto', duo: 'requinto' },
  { section: PASILLO_A, lead: 'violin', duo: 'requinto', pad: 'pad' },
]);

export const SCORE_SANJUANITO = composeScore(104, SANJUANITO, [
  { section: SANJUANITO_A, lead: 'rondador' },
  { section: SANJUANITO_A, lead: 'pingullo' },
  { section: SANJUANITO_B, lead: 'pingullo', duo: 'rondador' },
  { section: SANJUANITO_B, lead: 'quena', duo: 'rondador' },
  { section: SANJUANITO_A, lead: 'requinto', drums: false },
  { section: SANJUANITO_A, lead: 'quena', duo: 'rondador' },
  { section: SANJUANITO_B, lead: 'pingullo', duo: 'requinto' },
  { section: SANJUANITO_B, lead: 'quena', duo: 'rondador' },
]);

export const SCORE_ALBAZO = composeScore(168, ALBAZO, [
  { section: ALBAZO_A, lead: 'requinto' },
  { section: ALBAZO_A, lead: 'requinto', duo: 'requinto' },
  { section: ALBAZO_B, lead: 'pingullo' },
  { section: ALBAZO_B, lead: 'pingullo', duo: 'requinto' },
  { section: ALBAZO_A, lead: 'brass', duo: 'requinto' },
  { section: ALBAZO_A, lead: 'requinto', duo: 'requinto' },
  { section: ALBAZO_B, lead: 'quena', duo: 'requinto' },
  { section: ALBAZO_B, lead: 'brass', duo: 'requinto' },
]);

export const SCORE_YARAVI = composeScore(66, YARAVI, [
  { section: YARAVI_A, lead: 'quena', drums: false },
  { section: YARAVI_A, lead: 'violin', pad: 'pad' },
  { section: YARAVI_B, lead: 'quena', duo: 'rondador', pad: 'pad' },
  { section: YARAVI_A, lead: 'quena', duo: 'rondador' },
]);

export const SCORE_MARIMBA = composeScore(150, MARIMBA_NEGRA, [
  { section: MARIMBA_A, lead: 'marimba' },
  { section: MARIMBA_A, lead: 'marimba', duo: 'marimba' },
  { section: MARIMBA_B, lead: 'marimba' },
  { section: MARIMBA_B, lead: 'marimba', duo: 'marimba' },
  { section: MARIMBA_A, lead: 'marimba', drums: false },
  { section: MARIMBA_A, lead: 'marimba', duo: 'marimba' },
  { section: MARIMBA_B, lead: 'marimba', duo: 'marimba' },
  { section: MARIMBA_A, lead: 'marimba', duo: 'marimba' },
]);

export const TITLE_TRACK_ID: EcuadorTrackId = 'alma_en_los_labios';

const ACTION_MODES: ReadonlyArray<EraDefinition['missionMode']> = [
  'escape_ciudad',
  'sabotaje_corrupcion',
  'defender_zona',
  'oleada_resistencia',
  'encender_protesta',
  'coches_madera',
  'ciclismo_cumbre',
  'partido_gol_2001',
];

const PASILLO_SIERRA_VENUES: ReadonlyArray<EraDefinition['venue']> = [
  'gradas_garcia_moreno',
  'chimbacalle_tren',
  'basilica_quito',
  'taller_guayasamin_1950',
];

export function getEraTrackId(
  era: Pick<EraDefinition, 'venue' | 'missionMode' | 'isMemorial'>,
): EcuadorTrackId {
  if (era.isMemorial) return 'yaravi_memoria';
  if (era.missionMode === 'diablada_ritmo') return 'diablada_pillaro';
  if (era.missionMode === 'marcha_olimpica') return 'himno_nacional';
  if (era.venue === 'cancha_ecuavoley') return 'marimba_esmeraldas';
  if (ACTION_MODES.includes(era.missionMode)) return 'albazo_chasqui';
  const climate = getRegionalClimate(era.venue);
  if (climate === 'costa' || climate === 'galapagos') return 'pasillo_guayas';
  return PASILLO_SIERRA_VENUES.includes(era.venue) ? 'alma_en_los_labios' : 'sanjuanito_plaza';
}
