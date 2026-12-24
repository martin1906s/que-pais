import { buildSongScore, type SongSpec } from './licensedScores';
import type { EcuadorTrackId, TrackScore } from './musicScores';

/**
 * Licensed instrumental for a rights-review demo. The audio lives in src/assets/music/licensed/,
 * which git ignores: without the file nothing changes, so it can never ship unauthorized.
 * Name each file after the song, numbered for order, e.g. "1 Miénteme.mp3".
 */
// Vite inlines import.meta.glob at build time; the bun test runner has no such call and throws.
let files: Record<string, string> = {};
try {
  files = import.meta.glob('../assets/music/licensed/*.{mp3,ogg,m4a,wav}', {
    eager: true,
    query: '?url',
    import: 'default',
  }) as Record<string, string>;
} catch {
  files = {};
}

export interface LicensedTrack {
  url: string;
  title: string;
  artist: string;
  credit: string;
  /** Scenes whose synthesized music this track replaces: the title screen and the Quito pasillo chapters. */
  replaces: readonly EcuadorTrackId[];
}

/** Every audio file in the folder, in file-name order ("1 Miénteme.mp3", "2 …"); the leading number is dropped from the title. */
export const LICENSED_TRACKS: LicensedTrack[] = Object.entries(files)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, url]) => {
    const title = decodeURIComponent(path.split('/').pop()!.replace(/\.[^.]+$/, '')).replace(/^\d+\s*[-.]?\s*/, '');
    return {
      url,
      title,
      artist: 'Marqués',
      credit: `«${title}» · Marqués · demo para revisión de derechos`,
      replaces: ['alma_en_los_labios'],
    };
  });

/** @deprecated First file only; kept for callers that expect a single track. */
export const LICENSED_TRACK: LicensedTrack | null = LICENSED_TRACKS[0] ?? null;

/** Synthesized arrangements of the licensed songs (src/assets/music/licensed/*.ts exporting SONGS). */
export interface LicensedSong {
  title: string;
  credit: string;
  score: TrackScore;
}

let specs: SongSpec[] = [];
try {
  const modules = import.meta.glob('../assets/music/licensed/*.ts', { eager: true, import: 'SONGS' }) as Record<string, SongSpec[]>;
  specs = Object.values(modules).flat();
} catch {
  specs = [];
}

export const LICENSED_SONGS: LicensedSong[] = specs.map((spec) => ({
  title: spec.title,
  credit: `«${spec.title}» · Marqués · versión instrumental de ¡Qué País! · demo para revisión de derechos`,
  score: buildSongScore(spec),
}));

/** Scenes whose music the licensed songs replace: the title screen and the Quito pasillo chapters. */
export const LICENSED_SCENES: readonly EcuadorTrackId[] = ['alma_en_los_labios'];
