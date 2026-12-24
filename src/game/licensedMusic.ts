import type { EcuadorTrackId } from './musicScores';

/**
 * Licensed instrumental for a rights-review demo. The audio lives in src/assets/music/licensed/,
 * which git ignores: without the file nothing changes, so it can never ship unauthorized.
 * Name the file after the song, e.g. "Miénteme.mp3".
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

const [path, url] = Object.entries(files)[0] ?? [];
const title = path ? decodeURIComponent(path.split('/').pop()!.replace(/\.[^.]+$/, '')) : '';

export const LICENSED_TRACK: LicensedTrack | null = url
  ? {
      url,
      title,
      artist: 'Marqués',
      credit: `«${title}» · Marqués · versión instrumental de ¡Qué País! · demo para revisión de derechos`,
      replaces: ['alma_en_los_labios'],
    }
  : null;
