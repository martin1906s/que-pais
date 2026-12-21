export type EcuadorTrackId =
  | 'himno_nacional'
  | 'alma_en_los_labios'
  | 'la_bocina'
  | 'carpuela_bomba'
  | 'danzante_barro'
  | 'diablada_pillaro';

export interface AnthemClipSpec {
  id: EcuadorTrackId;
  title: string;
  shortLabel: string;
  genre: string;
  sourceLabel: string;
}

export interface AudioPlaybackState {
  anthemPlaying: boolean;
  anthemLoading: boolean;
  currentTrackId: EcuadorTrackId;
  currentTrackTitle: string;
  narrating: boolean;
  narrationLabel: string;
  speechSupported: boolean;
  muted: boolean;
  blockedByAutoplay: boolean;
}

/**
 * Repertorio musical ecuatoriano 100% offline (Web Audio API polifónico)
 * con instrumentos andinos/orquestales y planificador ligero para Android.
 */
export const ECUADOR_TRACKS: readonly AnthemClipSpec[] = [
  {
    id: 'himno_nacional',
    title: 'Himno Nacional del Ecuador',
    shortLabel: 'Himno Nacional',
    genre: 'Marcha 4/4 · Metales y Cuerdas',
    sourceLabel: 'Sintetizado polifónico (offline)',
  },
  {
    id: 'alma_en_los_labios',
    title: 'El Alma en los Labios',
    shortLabel: 'Alma en los Labios',
    genre: 'Pasillo 3/4 · Dúo de Requintos',
    sourceLabel: 'Sintetizado polifónico (offline)',
  },
  {
    id: 'la_bocina',
    title: 'La Bocina',
    shortLabel: 'La Bocina',
    genre: 'Fox Incaico 4/4 · Quena y Rondador',
    sourceLabel: 'Sintetizado polifónico (offline)',
  },
  {
    id: 'carpuela_bomba',
    title: 'Bomba de Carpuela',
    shortLabel: 'Carpuela / Bomba',
    genre: 'Bomba 6/8 · Marimba y Bomba',
    sourceLabel: 'Sintetizado polifónico (offline)',
  },
  {
    id: 'danzante_barro',
    title: 'Danzante del Barro (Tributo 1950)',
    shortLabel: 'Danzante 1950',
    genre: 'Danzante 6/8 · Obra Original',
    sourceLabel: 'Composición original offline',
  },
  {
    id: 'diablada_pillaro',
    title: 'Diablada de Píllaro (Banda Festiva)',
    shortLabel: 'Diablada Píllaro',
    genre: 'Sanjuanito 2/4 · Banda de Pueblo',
    sourceLabel: 'Composición original offline',
  },
];

export const HIMNO_NACIONAL_CLIP: AnthemClipSpec = ECUADOR_TRACKS[0];

// Pitch frequency lookup (Hz)
const N: Record<string, number> = {
  C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, G2: 98.0, A2: 110.0, Bb2: 116.54, B2: 123.47,
  C3: 130.81, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, Fs3: 185.0, G3: 196.0, Gs3: 207.65, A3: 220.0, Bb3: 233.08, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, Gs4: 415.3, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, Cs5: 554.37, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, Gs5: 830.61, A5: 880.0, Bb5: 932.33, B5: 987.77,
  C6: 1046.5, D6: 1174.66,
};

type VoiceStyle =
  | 'brass'
  | 'strings'
  | 'requinto'
  | 'guitar'
  | 'quena'
  | 'rondador'
  | 'charango'
  | 'marimba'
  | 'pad'
  | 'bass';

type NoteEvent = [string, number, number, number?]; // [note, beatStart, beatDur, vel]
type ChordEvent = [string[], number, number, VoiceStyle?]; // [notes, beatStart, beatDur, style]
type DrumHit = ['kick' | 'snare' | 'timpani' | 'cymbal' | 'bombo' | 'slap' | 'shaker', number, number?];

interface TrackScore {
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

// 1) Himno Nacional del Ecuador — Coro fiel en Fa mayor (4/4 estricto, 106 BPM, 9 compases = 36 tiempos)
const SCORE_HIMNO: TrackScore = {
  bpm: 106,
  totalBeats: 36,
  leadStyle: 'brass',
  harmonyStyle: 'strings',
  chordStyle: 'strings',
  melody: [
    // Compás 1-2: "¡Sal-ve, oh Pa-tria, mil ve-ces! ¡Oh Pa-tria!"
    ['C5', 0.0, 0.75, 0.92], ['C5', 0.75, 0.25, 0.86],
    ['F5', 1.0, 1.5, 1.0], ['A5', 2.5, 0.5, 0.95],
    ['A5', 3.0, 0.75, 0.96], ['A5', 3.75, 0.25, 0.88],
    ['C6', 4.0, 1.5, 1.0], ['D6', 5.5, 0.5, 0.98],
    ['C6', 6.0, 0.5, 0.96], ['Bb5', 6.5, 0.5, 0.95], ['C6', 7.0, 0.5, 0.96], ['A5', 7.5, 1.25, 1.0],
    // Compás 3-4: "¡Glo-ria a ti! (sol-sol-sol) ¡Glo-ria a ti! (fa-fa-fa)"
    ['Bb5', 9.0, 0.75, 0.98], ['A5', 9.75, 0.25, 0.9], ['G5', 10.0, 1.0, 0.96],
    ['G5', 11.25, 0.25, 0.84], ['G5', 11.5, 0.25, 0.86], ['G5', 11.75, 0.25, 0.9],
    ['A5', 12.0, 0.75, 0.98], ['G5', 12.75, 0.25, 0.9], ['F5', 13.0, 1.0, 0.98],
    ['F5', 14.25, 0.25, 0.84], ['F5', 14.5, 0.25, 0.86], ['F5', 14.75, 0.25, 0.9],
    // Compás 5-6: "Ya tu pe-cho, tu pe-cho re-bo-sa,"
    ['C5', 15.0, 0.75, 0.92], ['C5', 15.75, 0.25, 0.86],
    ['F5', 16.0, 1.5, 1.0], ['A5', 17.5, 0.5, 0.95],
    ['A5', 18.0, 0.75, 0.96], ['A5', 18.75, 0.25, 0.88],
    ['C6', 19.0, 1.5, 1.0], ['D6', 20.5, 0.5, 0.98],
    ['C6', 21.0, 0.5, 0.96], ['Bb5', 21.5, 0.5, 0.95], ['C6', 22.0, 0.5, 0.96], ['A5', 22.5, 1.5, 1.0],
    // Compás 7: "Go-zo y paz, ya tu pe-cho re-bo-sa;"
    ['Bb5', 24.0, 0.75, 0.98], ['A5', 24.75, 0.25, 0.9], ['G5', 25.0, 1.0, 0.96],
    ['G5', 26.0, 0.5, 0.9], ['A5', 26.5, 0.5, 0.92], ['Bb5', 27.0, 0.5, 0.95], ['C6', 27.5, 0.5, 0.98],
    // Compás 8: "Y tu fren-te, tu fren-te ra-dio-sa,"
    ['A5', 28.0, 0.5, 0.96], ['Bb5', 28.5, 0.5, 0.96], ['A5', 29.0, 0.5, 0.95], ['G5', 29.5, 0.5, 0.94],
    ['F5', 30.0, 0.75, 0.95], ['E5', 30.75, 0.25, 0.9], ['E5', 31.0, 1.0, 0.92],
    // Compás 9: "Más que el sol con-tem-pla-mos lu-cir."
    ['C5', 32.0, 0.5, 0.94], ['C5', 32.5, 0.5, 0.94], ['D5', 33.0, 0.5, 0.96], ['E5', 33.5, 0.5, 0.98],
    ['F5', 34.0, 0.5, 0.98], ['G5', 34.5, 0.5, 1.0], ['F5', 35.0, 1.0, 1.0],
  ],
  harmony: [
    // Contramelodía de cuerdas y trompas
    ['A4', 1.0, 2.0, 0.65], ['C5', 3.0, 1.0, 0.65], ['A5', 4.0, 2.0, 0.68], ['F5', 6.0, 1.5, 0.65], ['F5', 7.5, 1.5, 0.68],
    ['G5', 9.0, 1.0, 0.68], ['E5', 10.0, 2.0, 0.65], ['F5', 12.0, 1.0, 0.68], ['C5', 13.0, 2.0, 0.65],
    ['A4', 16.0, 2.0, 0.65], ['C5', 18.0, 1.0, 0.65], ['A5', 19.0, 2.0, 0.68], ['F5', 22.5, 1.5, 0.68],
    ['G5', 24.0, 2.0, 0.68], ['E5', 26.0, 2.0, 0.65], ['F5', 28.0, 2.0, 0.68], ['C5', 30.0, 2.0, 0.65],
    ['A4', 32.0, 2.0, 0.65], ['Bb4', 34.0, 1.0, 0.7], ['A4', 35.0, 1.0, 0.78],
  ],
  chords: [
    [['F3', 'A3', 'C4'], 0, 4], [['F3', 'A3', 'C4'], 4, 2], [['Bb3', 'D4', 'F4'], 6, 1.5], [['F3', 'A3', 'C4'], 7.5, 1.5],
    [['C3', 'G3', 'Bb3'], 9, 3], [['F3', 'A3', 'C4'], 12, 3],
    [['F3', 'A3', 'C4'], 15, 4], [['F3', 'A3', 'C4'], 19, 2], [['Bb3', 'D4', 'F4'], 21, 1.5], [['F3', 'A3', 'C4'], 22.5, 1.5],
    [['C3', 'G3', 'Bb3'], 24, 4], [['F3', 'A3', 'C4'], 28, 2], [['C3', 'E3', 'G3'], 30, 2],
    [['C3', 'G3', 'Bb3'], 32, 3], [['F3', 'A3', 'C4'], 35, 1],
  ],
  bass: [
    ['F2', 0, 1], ['C3', 1, 1], ['F2', 2, 1], ['C3', 3, 1],
    ['F2', 4, 1], ['A2', 5, 1], ['Bb2', 6, 1], ['F2', 7.5, 1.5],
    ['C2', 9, 1], ['G2', 10, 1], ['C3', 11, 1], ['F2', 12, 1], ['C3', 13, 1], ['F2', 14, 1],
    ['F2', 15, 1], ['C3', 16, 1], ['F2', 17, 1], ['C3', 18, 1],
    ['F2', 19, 1], ['A2', 20, 1], ['Bb2', 21, 1], ['F2', 22.5, 1.5],
    ['C2', 24, 1], ['G2', 25, 1], ['C2', 26, 1], ['G2', 27, 1],
    ['F2', 28, 1], ['A2', 29, 1], ['C2', 30, 1], ['G2', 31, 1],
    ['C2', 32, 1], ['G2', 33, 1], ['C2', 34, 1], ['F2', 35, 1],
  ],
  drums: [
    ...Array.from({ length: 18 }, (_, i): DrumHit[] => [
      ['timpani', i * 2, 0.85],
      ['snare', i * 2 + 1, 0.45],
      ...(i % 2 === 1 ? ([['snare', i * 2 + 1.75, 0.36]] as DrumHit[]) : []),
    ]).flat(),
    ['cymbal', 1.0, 0.55],
    ['cymbal', 16.0, 0.55],
    ['cymbal', 35.0, 0.7],
  ],
};

// 2) El Alma en los Labios — Pasillo Ecuatoriano en 3/4 estricto (La menor / Do mayor, 94 BPM, 16 compases = 48 tiempos)
const SCORE_ALMA: TrackScore = {
  bpm: 94,
  totalBeats: 48,
  leadStyle: 'requinto',
  harmonyStyle: 'requinto',
  chordStyle: 'guitar',
  melody: [
    // Compases 1-3: "Cuando de nuestro amor la llama apasionada"
    ['C5', 0.0, 0.5, 0.88], ['D5', 0.5, 0.5, 0.9], ['E5', 1.0, 0.5, 0.94], ['F5', 1.5, 0.75, 0.98],
    ['D5', 2.25, 0.25, 0.86], ['E5', 2.5, 0.5, 0.92], ['E5', 3.0, 1.5, 0.95],
    ['A5', 4.5, 0.5, 1.0], ['Gs5', 5.0, 0.5, 0.96], ['B5', 5.5, 0.5, 1.0], ['Gs5', 6.0, 0.75, 0.96], ['E5', 6.75, 2.0, 0.95],
    // Compases 4-6: "dentro tu pecho amante contemples ya extinguida"
    ['D5', 9.0, 0.5, 0.88], ['D5', 9.5, 0.5, 0.88], ['D5', 10.0, 0.5, 0.9], ['E5', 10.5, 0.5, 0.94], ['F5', 11.0, 0.75, 0.98],
    ['D5', 11.75, 0.25, 0.86], ['E5', 12.0, 0.5, 0.92], ['E5', 12.5, 1.0, 0.95],
    ['G5', 13.5, 0.5, 0.98], ['E5', 14.0, 0.5, 0.94], ['D5', 14.5, 0.5, 0.92], ['D5', 15.0, 0.5, 0.9], ['D5', 15.5, 0.5, 0.9], ['D5', 16.0, 1.75, 0.92],
    // Compases 7-8: "ya que solo por ti la vida me es amada"
    ['C5', 18.0, 0.5, 0.88], ['C5', 18.5, 0.5, 0.88], ['D5', 19.0, 0.5, 0.92], ['E5', 19.5, 0.5, 0.95], ['F5', 20.0, 0.75, 0.98], ['E5', 20.75, 0.75, 0.92],
    ['Cs5', 21.5, 0.5, 0.92], ['E5', 22.0, 0.5, 0.95], ['G5', 22.5, 0.5, 0.98], ['G5', 23.0, 0.5, 0.98], ['G5', 23.5, 1.25, 1.0],
    // Compases 9-11: "el día en que me faltes me arrancaré la vida"
    ['F5', 25.0, 0.5, 0.96], ['A5', 25.5, 0.5, 1.0], ['A5', 26.0, 0.5, 1.0], ['Gs5', 26.5, 0.5, 0.96], ['B5', 27.0, 0.5, 1.0], ['A5', 27.5, 1.25, 0.98],
    ['E5', 29.0, 0.5, 0.94], ['E5', 29.5, 0.5, 0.94], ['G5', 30.0, 0.5, 0.98], ['E5', 30.5, 0.5, 0.94],
    ['D5', 31.0, 0.5, 0.92], ['D5', 31.5, 0.5, 0.9], ['D5', 32.0, 0.5, 0.9], ['C5', 32.5, 1.75, 0.98],
    // Compases 12-16: Coro ("Porque mi pensamiento...")
    ['E5', 34.5, 0.5, 0.94], ['G5', 35.0, 0.5, 0.98], ['F5', 35.5, 0.5, 0.96], ['E5', 36.0, 0.5, 0.94], ['D5', 36.5, 0.5, 0.92], ['E5', 37.0, 1.0, 0.95],
    ['F5', 38.0, 0.5, 0.96], ['E5', 38.5, 0.5, 0.94], ['A5', 39.0, 0.75, 1.0], ['G5', 39.75, 0.5, 0.96], ['F5', 40.25, 0.5, 0.95], ['E5', 40.75, 1.25, 0.96],
    ['G5', 42.0, 0.5, 0.98], ['F5', 42.5, 0.5, 0.95], ['E5', 43.0, 0.5, 0.94], ['D5', 43.5, 0.5, 0.92],
    ['E5', 44.0, 0.5, 0.95], ['D5', 44.5, 0.5, 0.92], ['C5', 45.0, 2.5, 1.0],
  ],
  // Segundo requinto en terceras paralelas (sello del dúo ecuatoriano)
  harmony: [
    ['A4', 0.0, 0.5, 0.48], ['B4', 0.5, 0.5, 0.48], ['C5', 1.0, 0.5, 0.5], ['D5', 1.5, 0.75, 0.52], ['C5', 3.0, 1.5, 0.5],
    ['E5', 4.5, 0.5, 0.52], ['E5', 5.0, 0.5, 0.5], ['Gs5', 5.5, 0.5, 0.52], ['E5', 6.0, 0.75, 0.5], ['B4', 6.75, 2.0, 0.48],
    ['A4', 9.0, 1.0, 0.48], ['C5', 10.5, 0.5, 0.5], ['D5', 11.0, 0.75, 0.52], ['C5', 12.5, 1.0, 0.5], ['B4', 15.0, 2.0, 0.48],
    ['A4', 18.0, 1.0, 0.48], ['C5', 19.5, 0.5, 0.5], ['D5', 20.0, 0.75, 0.52], ['E5', 22.5, 2.0, 0.52],
    ['D5', 25.0, 0.5, 0.5], ['F5', 25.5, 1.0, 0.52], ['E5', 27.5, 1.25, 0.52], ['C5', 30.0, 0.5, 0.5], ['A4', 32.5, 1.75, 0.52],
    ['C5', 34.5, 0.5, 0.5], ['E5', 35.0, 0.5, 0.52], ['D5', 35.5, 0.5, 0.5], ['C5', 36.0, 0.5, 0.5], ['C5', 37.0, 1.0, 0.5],
    ['F5', 39.0, 0.75, 0.54], ['E5', 39.75, 0.5, 0.5], ['D5', 40.25, 0.5, 0.5], ['C5', 40.75, 1.25, 0.5],
    ['E5', 42.0, 0.5, 0.52], ['D5', 42.5, 0.5, 0.5], ['C5', 43.0, 0.5, 0.5], ['B4', 43.5, 0.5, 0.5], ['A4', 45.0, 2.5, 0.55],
  ],
  chords: [
    // Guitarra criolla 3/4: rasgueo cálido en tiempos 2 y 3 de cada compás
    ...([
      ['Am', 0], ['Am', 3], ['E7', 6], ['Dm', 9],
      ['E7', 12], ['G7', 15], ['C', 18], ['A7', 21],
      ['Dm', 24], ['E7', 27], ['G7', 30], ['C', 33],
      ['Am', 36], ['Dm', 39], ['E7', 42], ['Am', 45],
    ] as Array<[string, number]>).flatMap(([name, bar]): ChordEvent[] => {
      const map: Record<string, string[]> = {
        Am: ['A3', 'C4', 'E4'],
        E7: ['E3', 'Gs3', 'D4'],
        Dm: ['D3', 'F3', 'A3'],
        G7: ['G3', 'B3', 'F4'],
        C: ['C3', 'E3', 'G3'],
        A7: ['A3', 'Cs4', 'G4'],
      };
      const notes = map[name];
      return [
        [notes, bar + 1.0, 0.75, 'guitar'],
        [notes, bar + 2.0, 0.75, 'guitar'],
      ];
    }),
  ],
  bass: [
    ['A2', 0, 1.2], ['E2', 2.5, 0.5], ['A2', 3, 1.2], ['E2', 6, 1.2], ['D2', 9, 1.2],
    ['E2', 12, 1.2], ['G2', 15, 1.2], ['C2', 18, 1.2], ['A2', 21, 1.2],
    ['D2', 24, 1.2], ['E2', 27, 1.2], ['G2', 30, 1.2], ['C2', 33, 1.2],
    ['A2', 36, 1.2], ['D2', 39, 1.2], ['E2', 42, 1.2], ['A2', 45, 2.5],
  ],
  drums: [],
};

// 3) La Bocina — Fox Incaico fiel de Rudecindo Inga Vélez (4/4 estricto, 100 BPM, Quena + Rondador + Charango + Bombo)
const SCORE_BOCINA: TrackScore = {
  bpm: 100,
  totalBeats: 32,
  leadStyle: 'quena',
  harmonyStyle: 'rondador',
  chordStyle: 'charango',
  melody: [
    // Parte A ("Viviré en el campo, en el campo triste, que suenan bocinas que las toco yo")
    ['A4', 0.0, 0.5, 0.94], ['A4', 0.5, 0.5, 0.92], ['A4', 1.0, 0.5, 0.94], ['G4', 1.5, 0.5, 0.92], ['F4', 2.0, 1.0, 0.96], ['F4', 3.0, 1.0, 0.92],
    ['A4', 4.0, 0.5, 0.94], ['C5', 4.5, 0.5, 0.98], ['A4', 5.0, 0.5, 0.94], ['G4', 5.5, 0.5, 0.92], ['F4', 6.0, 1.0, 0.96], ['F4', 7.0, 1.0, 0.92],
    ['D4', 8.0, 0.5, 0.9], ['D4', 8.5, 0.5, 0.9], ['A4', 9.0, 0.5, 0.96], ['G4', 9.5, 0.5, 0.92], ['F4', 10.0, 0.5, 0.94], ['F4', 10.5, 0.5, 0.94], ['F4', 11.0, 1.0, 0.96],
    ['C5', 12.0, 0.5, 0.98], ['A4', 12.5, 0.5, 0.95], ['G4', 13.0, 0.5, 0.92], ['F4', 13.5, 0.5, 0.94], ['F4', 14.0, 1.75, 0.96],
    // Parte B ("Qué días tan bellos pasaba con ella...")
    ['A4', 16.0, 0.5, 0.95], ['A4', 16.5, 0.5, 0.94], ['A4', 17.0, 0.5, 0.96], ['D5', 17.5, 0.5, 1.0], ['D5', 18.0, 0.5, 1.0], ['C5', 18.5, 0.5, 0.96], ['C5', 19.0, 0.5, 0.96], ['C5', 19.5, 0.5, 0.96],
    ['D5', 20.0, 0.5, 1.0], ['A4', 20.5, 0.5, 0.94], ['A4', 21.0, 0.5, 0.94], ['A4', 21.5, 0.5, 0.95], ['D5', 22.0, 0.5, 1.0], ['D5', 22.5, 0.5, 1.0], ['C5', 23.0, 0.5, 0.96], ['C5', 23.5, 0.5, 0.96],
    ['D5', 24.0, 0.5, 1.0], ['A4', 24.5, 0.5, 0.95], ['A4', 25.0, 0.5, 0.95], ['C5', 25.5, 0.5, 0.98], ['A4', 26.0, 0.5, 0.95], ['G4', 26.5, 0.5, 0.92], ['F4', 27.0, 1.0, 0.96],
    ['D4', 28.0, 0.5, 0.92], ['D4', 28.5, 0.5, 0.92], ['F4', 29.0, 0.5, 0.95], ['A4', 29.5, 0.5, 0.96], ['C5', 30.0, 1.0, 0.98], ['D5', 31.0, 1.0, 1.0],
  ],
  // Eco de rondador andino (zampoña en terceras y quintas)
  harmony: [
    ['F4', 2.0, 1.5, 0.52], ['C5', 4.5, 0.5, 0.5], ['A4', 6.0, 1.5, 0.52],
    ['D5', 11.0, 1.0, 0.52], ['A4', 14.0, 1.75, 0.54],
    ['F5', 17.5, 1.0, 0.55], ['A4', 19.0, 1.0, 0.5], ['F5', 22.0, 1.0, 0.55],
    ['A4', 27.0, 1.0, 0.52], ['A4', 30.0, 1.0, 0.54], ['F5', 31.0, 1.0, 0.56],
  ],
  chords: [
    // Charango andino en contratiempos del Fox Incaico
    ...([
      ['Dm', 0], ['F', 2], ['A7', 4], ['Dm', 6],
      ['Dm', 8], ['F', 10], ['C', 12], ['F', 14],
      ['Dm', 16], ['F', 18], ['Dm', 20], ['F', 22],
      ['Bb', 24], ['F', 26], ['Dm', 28], ['A7', 30],
    ] as Array<[string, number]>).flatMap(([name, b]): ChordEvent[] => {
      const map: Record<string, string[]> = {
        Dm: ['D4', 'F4', 'A4'],
        F: ['F4', 'A4', 'C5'],
        A7: ['E4', 'G4', 'Cs5'],
        C: ['C4', 'E4', 'G4'],
        Bb: ['D4', 'F4', 'Bb4'],
      };
      const notes = map[name];
      return [
        [notes, b + 0.5, 0.45, 'charango'],
        [notes, b + 1.5, 0.45, 'charango'],
      ];
    }),
  ],
  bass: [
    ['D2', 0, 1], ['A2', 1, 1], ['F2', 2, 1], ['C3', 3, 1],
    ['A2', 4, 1], ['E2', 5, 1], ['D2', 6, 1], ['A2', 7, 1],
    ['D2', 8, 1], ['A2', 9, 1], ['F2', 10, 1], ['C3', 11, 1],
    ['C2', 12, 1], ['G2', 13, 1], ['F2', 14, 1], ['C3', 15, 1],
    ['D2', 16, 1], ['A2', 17, 1], ['F2', 18, 1], ['C3', 19, 1],
    ['D2', 20, 1], ['A2', 21, 1], ['F2', 22, 1], ['C3', 23, 1],
    ['Bb2', 24, 1], ['F2', 25, 1], ['F2', 26, 1], ['C3', 27, 1],
    ['D2', 28, 1], ['A2', 29, 1], ['A2', 30, 1], ['D2', 31, 1],
  ],
  drums: Array.from({ length: 8 }, (_, bar): DrumHit[] => {
    const b = bar * 4;
    return [
      ['bombo', b + 0.0, 0.92],
      ['shaker', b + 1.0, 0.48],
      ['bombo', b + 2.0, 0.75],
      ['bombo', b + 2.5, 0.62],
      ['shaker', b + 3.0, 0.52],
    ];
  }).flat(),
};

// 4) Bomba de Carpuela — Punteo exacto de Milton Tadeo (6/8 estricto, 126 BPM, Marimba + Requinto + Guitarra + Bomba)
const SCORE_CARPUELA: TrackScore = {
  bpm: 126,
  totalBeats: 24,
  leadStyle: 'marimba',
  harmonyStyle: 'requinto',
  chordStyle: 'guitar',
  melody: [
    // Punteo 1 fiel (Am -> C -> Am)
    ['E4', 0.0, 0.35, 0.88], ['A4', 0.35, 0.35, 0.92], ['A4', 0.7, 0.3, 0.9],
    ['B4', 1.0, 0.35, 0.94], ['C5', 1.35, 0.35, 0.96], ['D5', 1.7, 0.3, 0.96],
    ['E5', 2.0, 0.5, 1.0], ['E5', 2.5, 0.5, 0.96], ['D5', 3.0, 0.5, 0.95], ['C5', 3.5, 0.5, 0.94], ['A4', 4.0, 0.5, 0.92],
    ['C5', 4.5, 0.5, 0.95], ['G4', 5.0, 0.5, 0.9], ['C5', 5.5, 0.5, 0.95],
    ['E5', 6.0, 0.35, 0.98], ['E5', 6.35, 0.35, 0.96], ['E5', 6.7, 0.3, 0.96], ['E5', 7.0, 0.5, 0.98], ['E5', 7.5, 0.5, 0.98],
    ['G5', 8.0, 0.5, 1.0], ['G5', 8.5, 0.5, 1.0], ['E5', 9.0, 0.5, 0.96], ['D5', 9.5, 0.5, 0.95], ['C5', 10.0, 0.5, 0.94],
    ['D5', 10.5, 0.75, 0.96], ['A4', 11.25, 0.75, 0.95],
    // Riff 2 fiel (C -> Am: "Ya me voy, yo ya me voy...")
    ['E5', 12.0, 0.5, 1.0], ['D5', 12.5, 0.5, 0.96], ['C5', 13.0, 0.5, 0.95], ['A4', 13.5, 0.5, 0.94], ['G4', 14.0, 0.35, 0.92], ['E4', 14.35, 0.3, 0.9], ['G4', 14.65, 0.35, 0.94],
    ['E5', 15.0, 0.5, 1.0], ['D5', 15.5, 0.5, 0.96], ['C5', 16.0, 0.5, 0.95], ['A4', 16.5, 0.5, 0.94], ['G4', 17.0, 0.35, 0.92], ['E4', 17.35, 0.3, 0.9], ['A4', 17.65, 0.35, 0.96],
    ['E5', 18.0, 0.5, 1.0], ['D5', 18.5, 0.5, 0.96], ['C5', 19.0, 0.5, 0.95], ['A4', 19.5, 0.5, 0.94], ['G4', 20.0, 0.35, 0.92], ['E4', 20.35, 0.3, 0.9], ['G4', 20.65, 0.35, 0.94],
    ['E5', 21.0, 0.5, 1.0], ['D5', 21.5, 0.5, 0.96], ['C5', 22.0, 0.5, 0.95], ['A4', 22.5, 0.5, 0.94], ['G4', 23.0, 0.5, 0.92], ['A4', 23.5, 0.5, 1.0],
  ],
  // Requinto choteño doblando los acentos en octava/tercera
  harmony: [
    ['C5', 2.0, 0.5, 0.55], ['B4', 3.0, 0.5, 0.5], ['E4', 4.0, 0.5, 0.5],
    ['C5', 6.0, 0.5, 0.55], ['E5', 8.0, 0.5, 0.58], ['C5', 9.0, 0.5, 0.52], ['E4', 11.25, 0.75, 0.5],
    ['C5', 12.0, 0.5, 0.58], ['G4', 13.0, 0.5, 0.52], ['C5', 15.0, 0.5, 0.58], ['E4', 17.65, 0.35, 0.55],
    ['C5', 18.0, 0.5, 0.58], ['G4', 19.0, 0.5, 0.52], ['C5', 21.0, 0.5, 0.58], ['E4', 23.5, 0.5, 0.6],
  ],
  chords: [
    // Rasgueo de guitarra bomba en 6/8 (Am y C)
    ...([
      ['Am', 0], ['Am', 3], ['C', 6], ['Am', 9],
      ['C', 12], ['Am', 15], ['C', 18], ['Am', 21],
    ] as Array<[string, number]>).flatMap(([name, b]): ChordEvent[] => {
      const notes = name === 'Am' ? ['A3', 'C4', 'E4'] : ['C3', 'E3', 'G3'];
      return [
        [notes, b + 0.0, 0.6, 'guitar'],
        [notes, b + 1.0, 0.45, 'guitar'],
        [notes, b + 1.5, 0.6, 'guitar'],
        [notes, b + 2.5, 0.45, 'guitar'],
      ];
    }),
  ],
  bass: [
    ['A2', 0, 1], ['E2', 1.5, 1], ['A2', 3, 1], ['G2', 4.5, 1],
    ['C2', 6, 1], ['G2', 7.5, 1], ['A2', 9, 1], ['E2', 10.5, 1],
    ['C2', 12, 1], ['G2', 13.5, 1], ['A2', 15, 1], ['E2', 16.5, 1],
    ['C2', 18, 1], ['G2', 19.5, 1], ['A2', 21, 1], ['E2', 22.5, 1],
  ],
  drums: Array.from({ length: 8 }, (_, bar): DrumHit[] => {
    const b = bar * 3;
    return [
      ['bombo', b + 0.0, 1.0],
      ['shaker', b + 0.5, 0.5],
      ['slap', b + 1.0, 0.82],
      ['bombo', b + 1.5, 0.92],
      ['slap', b + 2.0, 0.74],
      ['shaker', b + 2.5, 0.58],
    ];
  }).flat(),
};

// 5) Danzante del Barro (Tributo 1950) — Composición 100% ORIGINAL en aire de danzante andino (6/8, 76 BPM, Mi menor)
// Libre de derechos de autor: melodía propia inspirada en la tertulia cultural quiteña de 1950.
const SCORE_DANZANTE_BARRO: TrackScore = {
  bpm: 76,
  totalBeats: 24, // 8 compases solemnes de danzante 6/8
  leadStyle: 'quena',
  harmonyStyle: 'rondador',
  chordStyle: 'guitar',
  melody: [
    // Frase A: invocación serena de la tierra andina (Em -> G -> D -> Em)
    ['E5', 0.0, 1.0, 0.94], ['G5', 1.0, 0.5, 0.96], ['Fs5', 1.5, 0.5, 0.92], ['E5', 2.0, 1.0, 0.94],
    ['B4', 3.0, 1.0, 0.9], ['D5', 4.0, 0.5, 0.94], ['E5', 4.5, 1.5, 0.96],
    ['G5', 6.0, 1.0, 1.0], ['Fs5', 7.0, 0.5, 0.94], ['E5', 7.5, 0.5, 0.92], ['D5', 8.0, 1.0, 0.94],
    ['B4', 9.0, 0.5, 0.9], ['A4', 9.5, 0.5, 0.88], ['B4', 10.0, 2.0, 0.94],
    // Frase B: respuesta cálida de bohemia quiteña (C -> G -> B7 -> Em)
    ['C5', 12.0, 1.0, 0.95], ['E5', 13.0, 0.5, 0.98], ['D5', 13.5, 0.5, 0.94], ['C5', 14.0, 1.0, 0.94],
    ['B4', 15.0, 1.0, 0.92], ['D5', 16.0, 0.5, 0.95], ['G4', 16.5, 1.5, 0.92],
    ['A4', 18.0, 0.5, 0.9], ['B4', 18.5, 0.5, 0.92], ['C5', 19.0, 0.5, 0.95], ['B4', 19.5, 0.5, 0.94], ['A4', 20.0, 1.0, 0.92],
    ['G4', 21.0, 0.5, 0.9], ['Fs4', 21.5, 0.5, 0.88], ['E4', 22.0, 2.0, 0.96],
  ],
  harmony: [
    ['B4', 0.0, 1.5, 0.5], ['B4', 2.0, 1.0, 0.48], ['G4', 4.5, 1.5, 0.5],
    ['D5', 6.0, 1.5, 0.52], ['A4', 8.0, 1.0, 0.48], ['Fs4', 10.0, 2.0, 0.5],
    ['G4', 12.0, 1.5, 0.5], ['G4', 15.0, 1.5, 0.48], ['Fs4', 19.0, 1.5, 0.5], ['B4', 22.0, 2.0, 0.54],
  ],
  chords: [
    ...([
      ['Em', 0], ['Em', 3], ['G', 6], ['B7', 9],
      ['C', 12], ['G', 15], ['Am', 18], ['Em', 21],
    ] as Array<[string, number]>).flatMap(([name, b]): ChordEvent[] => {
      const map: Record<string, string[]> = {
        Em: ['E3', 'G3', 'B3'],
        G: ['G3', 'B3', 'D4'],
        B7: ['Fs3', 'A3', 'B3'],
        C: ['C3', 'E3', 'G3'],
        Am: ['A3', 'C4', 'E4'],
      };
      const notes = map[name];
      return [
        [notes, b + 0.0, 1.2, 'guitar'],
        [notes, b + 1.5, 1.0, 'charango'],
      ];
    }),
  ],
  bass: [
    ['E2', 0, 1.5], ['B2', 1.5, 1.5], ['E2', 3, 1.5], ['B2', 4.5, 1.5],
    ['G2', 6, 1.5], ['D2', 7.5, 1.5], ['B2', 9, 1.5], ['Fs3', 10.5, 1.5],
    ['C2', 12, 1.5], ['G2', 13.5, 1.5], ['G2', 15, 1.5], ['D2', 16.5, 1.5],
    ['A2', 18, 1.5], ['B2', 19.5, 1.5], ['E2', 21, 3.0],
  ],
  // Cadencia ceremonial del danzante andino (bombo profundo + chajchas suaves)
  drums: Array.from({ length: 8 }, (_, bar): DrumHit[] => {
    const b = bar * 3;
    return [
      ['bombo', b + 0.0, 0.95],
      ['shaker', b + 1.0, 0.35],
      ['bombo', b + 1.5, 0.72],
      ['shaker', b + 2.5, 0.4],
    ];
  }).flat(),
};

// 6) Diablada de Píllaro — Banda de Pueblo Andina festiva 100% original (2/4, 132 BPM, Mi menor)
const SCORE_DIABLADA: TrackScore = {
  bpm: 132,
  totalBeats: 32,
  leadStyle: 'brass',
  harmonyStyle: 'quena',
  chordStyle: 'charango',
  melody: [
    ['E5', 0.0, 0.5, 0.96], ['G5', 0.5, 0.5, 1.0], ['B5', 1.0, 0.5, 1.0], ['B5', 1.5, 0.5, 0.95],
    ['A5', 2.0, 0.5, 0.96], ['G5', 2.5, 0.5, 0.94], ['E5', 3.0, 1.0, 0.98],
    ['G5', 4.0, 0.5, 0.96], ['A5', 4.5, 0.5, 0.98], ['B5', 5.0, 0.5, 1.0], ['A5', 5.5, 0.5, 0.96],
    ['G5', 6.0, 0.5, 0.95], ['Fs5', 6.5, 0.5, 0.92], ['E5', 7.0, 1.0, 0.98],
    ['E5', 8.0, 0.5, 0.96], ['G5', 8.5, 0.5, 1.0], ['B5', 9.0, 0.5, 1.0], ['D6', 9.5, 0.5, 1.0],
    ['B5', 10.0, 0.5, 0.98], ['A5', 10.5, 0.5, 0.95], ['G5', 11.0, 1.0, 0.96],
    ['A5', 12.0, 0.5, 0.98], ['G5', 12.5, 0.5, 0.95], ['Fs5', 13.0, 0.5, 0.94], ['D5', 13.5, 0.5, 0.92],
    ['E5', 14.0, 1.5, 1.0],
    // Parte B — zapateo de diablos en la plaza
    ['B5', 16.0, 0.5, 1.0], ['B5', 16.5, 0.5, 0.96], ['A5', 17.0, 0.5, 0.96], ['G5', 17.5, 0.5, 0.95],
    ['A5', 18.0, 0.5, 0.98], ['G5', 18.5, 0.5, 0.95], ['E5', 19.0, 1.0, 0.98],
    ['G5', 20.0, 0.5, 0.98], ['G5', 20.5, 0.5, 0.95], ['Fs5', 21.0, 0.5, 0.94], ['E5', 21.5, 0.5, 0.94],
    ['D5', 22.0, 0.5, 0.94], ['E5', 22.5, 0.5, 0.96], ['G5', 23.0, 1.0, 0.98],
    ['B5', 24.0, 0.5, 1.0], ['D6', 24.5, 0.5, 1.0], ['B5', 25.0, 0.5, 0.98], ['A5', 25.5, 0.5, 0.96],
    ['G5', 26.0, 0.5, 0.96], ['A5', 26.5, 0.5, 0.98], ['B5', 27.0, 1.0, 1.0],
    ['A5', 28.0, 0.5, 0.96], ['G5', 28.5, 0.5, 0.95], ['Fs5', 29.0, 0.5, 0.94], ['G5', 29.5, 0.5, 0.95],
    ['E5', 30.0, 2.0, 1.0],
  ],
  harmony: [
    ['G5', 1.0, 1.0, 0.52], ['B4', 3.0, 1.0, 0.5], ['G5', 5.0, 1.0, 0.52], ['B4', 7.0, 1.0, 0.5],
    ['G5', 9.0, 1.0, 0.54], ['B4', 11.0, 1.0, 0.5], ['B4', 14.0, 1.5, 0.52],
    ['G5', 16.0, 1.0, 0.54], ['B4', 19.0, 1.0, 0.5], ['D5', 20.0, 1.0, 0.52], ['B4', 23.0, 1.0, 0.5],
    ['G5', 24.0, 1.0, 0.55], ['G5', 27.0, 1.0, 0.54], ['B4', 30.0, 2.0, 0.56],
  ],
  chords: Array.from({ length: 16 }, (_, i): ChordEvent => {
    const chords = [
      ['E4', 'G4', 'B4'], ['E4', 'G4', 'B4'], ['G4', 'B4', 'D5'], ['E4', 'G4', 'B4'],
      ['E4', 'G4', 'B4'], ['G4', 'B4', 'D5'], ['D4', 'Fs4', 'A4'], ['E4', 'G4', 'B4'],
      ['C4', 'E4', 'G4'], ['E4', 'G4', 'B4'], ['G4', 'B4', 'D5'], ['G4', 'B4', 'D5'],
      ['C4', 'E4', 'G4'], ['G4', 'B4', 'D5'], ['B3', 'Fs4', 'A4'], ['E4', 'G4', 'B4'],
    ];
    return [chords[i], i * 2 + 0.5, 0.45, 'charango'];
  }),
  bass: Array.from({ length: 16 }, (_, i): NoteEvent => {
    const roots = ['E2', 'B2', 'G2', 'E2', 'E2', 'G2', 'D2', 'E2', 'C2', 'E2', 'G2', 'D2', 'C2', 'G2', 'B2', 'E2'];
    return [roots[i], i * 2, 1.0, 0.92];
  }),
  drums: Array.from({ length: 16 }, (_, i): DrumHit[] => [
    ['bombo', i * 2, 1.0],
    ['snare', i * 2 + 0.5, 0.5],
    ['bombo', i * 2 + 1.0, 0.85],
    ['cymbal', i * 2 + 1.5, 0.32],
  ]).flat(),
};

const SCORES: Record<EcuadorTrackId, TrackScore> = {
  himno_nacional: SCORE_HIMNO,
  alma_en_los_labios: SCORE_ALMA,
  la_bocina: SCORE_BOCINA,
  carpuela_bomba: SCORE_CARPUELA,
  danzante_barro: SCORE_DANZANTE_BARRO,
  diablada_pillaro: SCORE_DIABLADA,
};

type AudioListener = (state: AudioPlaybackState) => void;

class HistoricalAudioController {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private tickTimer: number | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private listeners = new Set<AudioListener>();
  private muted = false;

  // Streaming lookahead cursor
  private activeTrackId: EcuadorTrackId = 'himno_nacional';
  private cycleStartTime = 0;
  private scheduledUntilBeat = -0.001;

  private state: AudioPlaybackState = {
    anthemPlaying: false,
    anthemLoading: false,
    currentTrackId: 'himno_nacional',
    currentTrackTitle: ECUADOR_TRACKS[0].title,
    narrating: false,
    narrationLabel: '',
    speechSupported:
      typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined',
    muted: false,
    blockedByAutoplay: false,
  };

  constructor() {
    // Detener audio inmediatamente si la app/pestaña pasa a segundo plano o se cierra
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.stopAll();
        }
      });
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', () => this.stopAll());
      window.addEventListener('beforeunload', () => this.stopAll());
    }
  }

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

  public selectTrack(id: EcuadorTrackId): void {
    const spec = ECUADOR_TRACKS.find((t) => t.id === id) ?? ECUADOR_TRACKS[0];
    const wasPlaying = this.state.anthemPlaying;
    this.emit({ currentTrackId: spec.id, currentTrackTitle: spec.title });
    if (wasPlaying) {
      this.playTrack(spec.id);
    }
  }

  public nextTrack(): void {
    const idx = ECUADOR_TRACKS.findIndex((t) => t.id === this.state.currentTrackId);
    const next = ECUADOR_TRACKS[(idx + 1) % ECUADOR_TRACKS.length];
    this.playTrack(next.id);
  }

  public stopAnthem(): void {
    if (this.tickTimer !== null) {
      window.clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    if (this.masterGain && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(0.0001, now);
        this.masterGain.disconnect();
      } catch {
        // Ignore disconnect error
      }
      this.masterGain = null;
    }
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {});
    }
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

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private ensureNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.25);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private scheduleNote(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    start: number,
    dur: number,
    style: VoiceStyle,
    vel = 0.9,
  ): void {
    const safeDur = Math.max(0.08, dur);
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    if (style === 'brass') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, start);
      osc2.frequency.setValueAtTime(freq * 1.0035, start);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(3000, freq * 4.2), start);
      filter.frequency.exponentialRampToValueAtTime(Math.min(1900, freq * 2.5), start + safeDur);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.32 * vel, start + 0.03);
      gain.gain.setValueAtTime(0.26 * vel, start + Math.max(0.04, safeDur - 0.04));
      gain.gain.exponentialRampToValueAtTime(0.0001, start + safeDur + 0.05);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc1.start(start);
      osc2.start(start);
      osc1.stop(start + safeDur + 0.07);
      osc2.stop(start + safeDur + 0.07);
      return;
    }

    if (style === 'strings') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq * 0.997, start);
      osc2.frequency.setValueAtTime(freq * 1.003, start);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1450, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.11 * vel, start + Math.min(0.12, safeDur * 0.35));
      gain.gain.exponentialRampToValueAtTime(0.0001, start + safeDur + 0.08);
      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc1.start(start);
      osc2.start(start);
      osc1.stop(start + safeDur + 0.1);
      osc2.stop(start + safeDur + 0.1);
      return;
    }

    if (style === 'requinto') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, start);
      osc2.frequency.setValueAtTime(freq * 2, start);
      g2.gain.setValueAtTime(0.22, start);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2800, start);
      filter.frequency.exponentialRampToValueAtTime(820, start + safeDur);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.42 * vel, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + safeDur + 0.14);

      osc1.connect(filter);
      osc2.connect(g2);
      g2.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc1.start(start);
      osc2.start(start);
      osc1.stop(start + safeDur + 0.16);
      osc2.stop(start + safeDur + 0.16);
      return;
    }

    if (style === 'guitar' || style === 'charango') {
      const osc = ctx.createOscillator();
      osc.type = style === 'charango' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(style === 'charango' ? 2400 : 1400, start);
      filter.frequency.exponentialRampToValueAtTime(520, start + safeDur);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime((style === 'charango' ? 0.09 : 0.13) * vel, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + safeDur + 0.08);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc.start(start);
      osc.stop(start + safeDur + 0.1);
      return;
    }

    if (style === 'quena' || style === 'rondador') {
      const osc = ctx.createOscillator();
      const vib = ctx.createOscillator();
      const vibGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      vib.frequency.setValueAtTime(style === 'quena' ? 5.4 : 4.2, start);
      vibGain.gain.setValueAtTime(freq * (style === 'quena' ? 0.008 : 0.005), start);
      vib.connect(vibGain);
      vibGain.connect(osc.frequency);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime((style === 'quena' ? 0.42 : 0.24) * vel, start + 0.045);
      gain.gain.setValueAtTime((style === 'quena' ? 0.35 : 0.2) * vel, start + Math.max(0.06, safeDur - 0.05));
      gain.gain.exponentialRampToValueAtTime(0.0001, start + safeDur + 0.07);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(start);
      vib.start(start);
      osc.stop(start + safeDur + 0.09);
      vib.stop(start + safeDur + 0.09);
      return;
    }

    if (style === 'marimba') {
      const osc = ctx.createOscillator();
      const harm = ctx.createOscillator();
      const hGain = ctx.createGain();
      osc.type = 'sine';
      harm.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      harm.frequency.setValueAtTime(freq * 4, start);
      hGain.gain.setValueAtTime(0.16 * vel, start);
      hGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.065);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.48 * vel, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(0.16, safeDur));

      osc.connect(gain);
      harm.connect(hGain);
      hGain.connect(gain);
      gain.connect(dest);
      osc.start(start);
      harm.start(start);
      osc.stop(start + safeDur + 0.06);
      harm.stop(start + 0.085);
      return;
    }

    if (style === 'pad') {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1150, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.11 * vel, start + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + safeDur + 0.05);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc.start(start);
      osc.stop(start + safeDur + 0.07);
      return;
    }

    // Bass / tuba
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.36 * vel, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + safeDur + 0.06);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(start);
    osc.stop(start + safeDur + 0.08);
  }

  private scheduleDrum(
    ctx: AudioContext,
    dest: AudioNode,
    kind: DrumHit[0],
    start: number,
    vel = 0.7,
  ): void {
    if (kind === 'kick' || kind === 'bombo' || kind === 'timpani') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const f0 = kind === 'timpani' ? 105 : kind === 'bombo' ? 116 : 138;
      const f1 = kind === 'timpani' ? 65 : kind === 'bombo' ? 46 : 40;
      const tail = kind === 'timpani' ? 0.3 : kind === 'bombo' ? 0.25 : 0.18;
      osc.frequency.setValueAtTime(f0, start);
      osc.frequency.exponentialRampToValueAtTime(f1, start + 0.14);
      gain.gain.setValueAtTime(0.42 * vel, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + tail);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(start);
      osc.stop(start + tail + 0.03);
      return;
    }

    const src = ctx.createBufferSource();
    src.buffer = this.ensureNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    if (kind === 'snare') {
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(1400, start);
      gain.gain.setValueAtTime(0.24 * vel, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);
    } else if (kind === 'cymbal') {
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(5200, start);
      gain.gain.setValueAtTime(0.16 * vel, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);
    } else if (kind === 'slap') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(920, start);
      filter.Q.setValueAtTime(2.5, start);
      gain.gain.setValueAtTime(0.28 * vel, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.085);
    } else {
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(4200, start);
      gain.gain.setValueAtTime(0.12 * vel, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.06);
    }

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(start);
    src.stop(start + (kind === 'cymbal' ? 0.25 : 0.14));
  }

  private pumpScheduler(): void {
    if (!this.ctx || !this.masterGain || !this.state.anthemPlaying) return;
    if (typeof document !== 'undefined' && document.hidden) {
      this.stopAnthem();
      return;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const score = SCORES[this.activeTrackId];
    const beatSec = 60 / score.bpm;
    const lookaheadSec = 0.35;
    const now = this.ctx.currentTime;

    const cycleDurSec = score.totalBeats * beatSec;
    while (
      now + lookaheadSec >= this.cycleStartTime + cycleDurSec &&
      this.scheduledUntilBeat >= score.totalBeats - 0.001
    ) {
      this.cycleStartTime += cycleDurSec;
      this.scheduledUntilBeat = -0.001;
    }

    const targetBeat = Math.min(
      score.totalBeats,
      (now + lookaheadSec - this.cycleStartTime) / beatSec,
    );
    if (targetBeat <= this.scheduledUntilBeat) return;

    const fromBeat = this.scheduledUntilBeat;
    const dest = this.masterGain;

    for (const [note, beat, dur, vel = 0.9] of score.melody) {
      if (beat > fromBeat && beat <= targetBeat) {
        const f = N[note];
        if (f) {
          this.scheduleNote(
            this.ctx,
            dest,
            f,
            Math.max(now, this.cycleStartTime + beat * beatSec),
            dur * beatSec,
            score.leadStyle,
            vel,
          );
        }
      }
    }
    if (score.harmony) {
      const hStyle = score.harmonyStyle ?? score.leadStyle;
      for (const [note, beat, dur, vel = 0.5] of score.harmony) {
        if (beat > fromBeat && beat <= targetBeat) {
          const f = N[note];
          if (f) {
            this.scheduleNote(
              this.ctx,
              dest,
              f,
              Math.max(now, this.cycleStartTime + beat * beatSec),
              dur * beatSec,
              hStyle,
              vel,
            );
          }
        }
      }
    }
    for (const [chord, beat, dur, cStyle] of score.chords) {
      if (beat > fromBeat && beat <= targetBeat) {
        const style = cStyle ?? score.chordStyle ?? 'pad';
        const baseStart = Math.max(now, this.cycleStartTime + beat * beatSec);
        chord.forEach((note, idx) => {
          const f = N[note];
          if (f) {
            // Ligero arpegiado en guitarra/charango para sonar natural
            const strumOffset = style === 'guitar' || style === 'charango' ? idx * 0.014 : 0;
            this.scheduleNote(this.ctx!, dest, f, baseStart + strumOffset, dur * beatSec, style, 0.85);
          }
        });
      }
    }
    for (const [note, beat, dur, vel = 0.85] of score.bass) {
      if (beat > fromBeat && beat <= targetBeat) {
        const f = N[note];
        if (f) {
          this.scheduleNote(
            this.ctx,
            dest,
            f,
            Math.max(now, this.cycleStartTime + beat * beatSec),
            dur * beatSec,
            'bass',
            vel,
          );
        }
      }
    }
    for (const [kind, beat, vel = 0.75] of score.drums) {
      if (beat > fromBeat && beat <= targetBeat) {
        this.scheduleDrum(this.ctx, dest, kind, Math.max(now, this.cycleStartTime + beat * beatSec), vel);
      }
    }

    this.scheduledUntilBeat = targetBeat;
  }

  public playTrack(trackId: EcuadorTrackId): void {
    if (typeof window === 'undefined') return;
    const spec = ECUADOR_TRACKS.find((t) => t.id === trackId) ?? ECUADOR_TRACKS[0];
    this.muted = false;
    this.stopAnthem();

    try {
      const ctx = this.ensureAudioContext();
      if (!ctx) return;

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.55, ctx.currentTime);
      if (typeof ctx.createDynamicsCompressor === 'function') {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-14, ctx.currentTime);
        comp.ratio.setValueAtTime(4, ctx.currentTime);
        master.connect(comp);
        comp.connect(ctx.destination);
      } else {
        master.connect(ctx.destination);
      }

      this.masterGain = master;
      this.activeTrackId = spec.id;
      this.cycleStartTime = ctx.currentTime + 0.03;
      this.scheduledUntilBeat = -0.001;

      this.emit({
        muted: false,
        anthemPlaying: true,
        anthemLoading: false,
        currentTrackId: spec.id,
        currentTrackTitle: spec.title,
        blockedByAutoplay: false,
      });

      this.pumpScheduler();
      this.tickTimer = window.setInterval(() => this.pumpScheduler(), 110);
    } catch {
      this.emit({ anthemPlaying: false, anthemLoading: false, blockedByAutoplay: true });
    }
  }

  public playAnthem(): void {
    if (this.state.anthemPlaying) return;
    this.playTrack(this.state.currentTrackId);
  }

  public toggleAnthem(): void {
    if (this.state.anthemPlaying) this.stopAnthem();
    else this.playTrack(this.state.currentTrackId);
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
