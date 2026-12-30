import { historicalAudio, type EcuadorTrackId } from './historicalAudio';
import { streetVoiceEngine } from './voiceEngine';
import { getVolumes, onVolumeChange } from './volume';

export type RadioStationId =
  | 'exitos_fm'
  | 'pasillos_fm'
  | 'fiesta_fm'
  | 'costa_fm'
  | 'noticias_fm'
  | 'off';

export interface RadioStationSpec {
  id: RadioStationId;
  freq: string;
  name: string;
  tagline: string;
  color: string;
  mode: 'mp3' | 'synth' | 'news' | 'off';
  synthTracks?: EcuadorTrackId[];
}

export const RADIO_STATIONS: readonly RadioStationSpec[] = [
  {
    id: 'exitos_fm',
    freq: '98.5 FM',
    name: 'Éxitos Nacionales',
    tagline: 'Música ecuatoriana en alta fidelidad',
    color: '#FACC15',
    mode: 'mp3',
  },
  {
    id: 'pasillos_fm',
    freq: '92.1 FM',
    name: 'Pasillos & Bohemia',
    tagline: 'Requintos y nostalgia de Quito y Guayaquil',
    color: '#38BDF8',
    mode: 'synth',
    synthTracks: ['alma_en_los_labios', 'pasillo_guayas', 'yaravi_memoria'],
  },
  {
    id: 'fiesta_fm',
    freq: '104.9 FM',
    name: 'Sanjuanito Estéreo',
    tagline: 'Banda de pueblo, Diablada y Albazo',
    color: '#F97316',
    mode: 'synth',
    synthTracks: ['diablada_pillaro', 'sanjuanito_plaza', 'albazo_chasqui', 'danzante_barro'],
  },
  {
    id: 'costa_fm',
    freq: '101.3 FM',
    name: 'Costa & Marimba',
    tagline: 'Ritmo afroesmeraldeño y brisa del Pacífico',
    color: '#10B981',
    mode: 'synth',
    synthTracks: ['marimba_esmeraldas', 'pasillo_guayas'],
  },
  {
    id: 'noticias_fm',
    freq: '95.7 FM',
    name: 'Radio Carondelet',
    tagline: 'Boletines de tránsito y noticias al instante',
    color: '#EF4444',
    mode: 'news',
    synthTracks: ['himno_nacional', 'danzante_barro'],
  },
  {
    id: 'off',
    freq: 'OFF',
    name: 'Radio Apagada',
    tagline: 'Solo el sonido de la calle',
    color: '#94A3B8',
    mode: 'off',
  },
];

export interface LicensedSong {
  title: string;
  url: string;
}

function discoverLicensedSongs(): LicensedSong[] {
  try {
    const meta = import.meta as unknown as {
      glob?: (pattern: string, opts: { eager: true; import: 'default' }) => Record<string, string>;
    };
    if (typeof meta.glob !== 'function') return [];
    const mods = meta.glob('../../assets/music/licensed/*.mp3', { eager: true, import: 'default' });
    return Object.entries(mods)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([path, url]) => {
        const base = path.split('/').pop() ?? path;
        const title = base.replace(/\.mp3$/i, '').replace(/^\d+\s+/, '');
        return { title, url };
      });
  } catch {
    return [];
  }
}

const LICENSED_SONGS: LicensedSong[] = discoverLicensedSongs();
const NEWS_IDS = ['radio_news_1', 'radio_news_2', 'radio_news_3'] as const;

export interface RadioState {
  stationId: RadioStationId;
  stationName: string;
  freq: string;
  nowPlaying: string;
  color: string;
}

class EcuadorRadioController {
  private stationIndex = 0;
  private mp3Index = 0;
  private newsIndex = 0;
  private audioEl: HTMLAudioElement | null = null;
  private active = false;
  private muted = false;
  private liveHeadline: string | null = null;

  constructor() {
    onVolumeChange(({ music }) => {
      if (this.audioEl) this.audioEl.volume = 0.55 * music;
    });
  }

  public getLicensedSongs(): readonly LicensedSong[] {
    return LICENSED_SONGS;
  }

  /** Broadcasts a live Radio Carondelet breaking-news flash about what the player just did. */
  public announceLiveEvent(headline: string): void {
    this.liveHeadline = headline;
    if (!this.muted && this.active && RADIO_STATIONS[this.stationIndex].id === 'noticias_fm') {
      streetVoiceEngine.speakCategory('radio', undefined, null, null, 0, 1200, headline);
    }
  }

  public getState(): RadioState {
    const st = RADIO_STATIONS[this.stationIndex];
    let nowPlaying = st.tagline;
    if (st.mode === 'mp3' && LICENSED_SONGS.length > 0) {
      nowPlaying = LICENSED_SONGS[this.mp3Index % LICENSED_SONGS.length].title;
    } else if (st.mode === 'news' && this.liveHeadline) {
      nowPlaying = this.liveHeadline;
    } else if (st.mode === 'off') {
      nowPlaying = 'Silencio';
    }
    return {
      stationId: st.id,
      stationName: st.name,
      freq: st.freq,
      nowPlaying,
      color: st.color,
    };
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.audioEl) {
      this.audioEl.muted = muted;
      if (muted) this.audioEl.pause();
    }
  }

  public setStation(id: RadioStationId): RadioState {
    const idx = RADIO_STATIONS.findIndex((s) => s.id === id);
    if (idx >= 0) this.stationIndex = idx;
    this.active = id !== 'off';
    this.applyStation();
    return this.getState();
  }

  public nextStation(): RadioState {
    this.stationIndex = (this.stationIndex + 1) % RADIO_STATIONS.length;
    this.active = RADIO_STATIONS[this.stationIndex].id !== 'off';
    this.applyStation();
    return this.getState();
  }

  /** Canción siguiente (1) o anterior (-1) sin cambiar de emisora. */
  public skipSong(step: 1 | -1): RadioState {
    const st = RADIO_STATIONS[this.stationIndex];
    if (st.mode === 'mp3' && LICENSED_SONGS.length > 0) {
      this.playMp3Index(this.mp3Index + step);
    } else if (st.mode !== 'off') {
      historicalAudio.skipTrack(step, st.synthTracks);
    }
    return this.getState();
  }

  public stop(): void {
    this.active = false;
    this.stopMp3();
  }

  private stopMp3(): void {
    if (!this.audioEl) return;
    try {
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
    } catch {
      // Ignore
    }
  }

  private playMp3Index(index: number): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined' || LICENSED_SONGS.length === 0) {
      // Fallback to synth if no MP3s available in test environment
      historicalAudio.playTrack('sanjuanito_plaza');
      return;
    }
    this.mp3Index = ((index % LICENSED_SONGS.length) + LICENSED_SONGS.length) % LICENSED_SONGS.length;
    const song = LICENSED_SONGS[this.mp3Index];
    historicalAudio.stopAnthem();
    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.volume = 0.55 * getVolumes().music;
      this.audioEl.addEventListener('ended', () => {
        if (this.active && RADIO_STATIONS[this.stationIndex].mode === 'mp3') {
          this.playMp3Index(this.mp3Index + 1);
        }
      });
    }
    this.audioEl.muted = this.muted;
    this.audioEl.src = song.url;
    if (!this.muted) {
      void this.audioEl.play().catch(() => {});
    }
  }

  private applyStation(): void {
    const st = RADIO_STATIONS[this.stationIndex];
    if (st.mode === 'off') {
      this.stopMp3();
      historicalAudio.stopAnthem();
      return;
    }
    if (st.mode === 'mp3') {
      this.playMp3Index(this.mp3Index);
      return;
    }
    this.stopMp3();
    const list = st.synthTracks ?? ['sanjuanito_plaza'];
    const track = list[Math.floor(Math.random() * list.length)];
    historicalAudio.playTrack(track);
    if (st.mode === 'news') {
      const newsId = NEWS_IDS[this.newsIndex % NEWS_IDS.length];
      this.newsIndex++;
      streetVoiceEngine.speakById(newsId, null, null, 0, 500);
    }
  }
}

export const ecuadorRadio = new EcuadorRadioController();
