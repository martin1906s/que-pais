import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { useEffect, useState, type CSSProperties } from 'react';
import {
  ECUADOR_TRACKS,
  historicalAudio,
  type AudioPlaybackState,
  type EcuadorTrackId,
} from '../game/historicalAudio';
import { LICENSED_TRACKS } from '../game/licensedMusic';
import { uiConfirm, uiTick } from './ui';

/** Color de la carcasa de cada casete: así cada canción se reconoce de un vistazo. */
const SHELL_COLOR: Record<EcuadorTrackId, string> = {
  himno_nacional: '#ffd100',
  alma_en_los_labios: '#3a7bd5',
  danzante_barro: '#c96a2b',
  diablada_pillaro: '#7b2cbf',
  pasillo_guayas: '#0f8b8d',
  sanjuanito_plaza: '#f26419',
  albazo_chasqui: '#d81b60',
  yaravi_memoria: '#5d6d7e',
  marimba_esmeraldas: '#00a86b',
};

function Reel({ size }: { size: number }) {
  // `size` es el radio de la cinta enrollada: cambia según la canción (cuánto "avanzó" la cinta).
  return (
    <span className="cassette-reel-wrap" aria-hidden="true">
      <span className="cassette-spool" style={{ width: size, height: size }} />
      <svg className="cassette-reel" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="13" fill="#fdf6e3" stroke="#111" strokeWidth="2" />
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <rect
            key={deg}
            x="18.5"
            y="7.5"
            width="3"
            height="6"
            fill="#111"
            transform={`rotate(${deg} 20 20)`}
          />
        ))}
        <circle cx="20" cy="20" r="4.5" fill="#111" />
      </svg>
    </span>
  );
}

/**
 * Casetera interactiva: el casete muestra la canción elegida, los carretes giran
 * mientras suena y al cambiar de pista el casete sale y entra otro.
 * Tocar el casete reproduce o pausa; la lista de abajo es la carátula (J-card).
 */
export function CassettePlayer() {
  const [audio, setAudio] = useState<AudioPlaybackState>(() => historicalAudio.getState());
  useEffect(() => historicalAudio.subscribe(setAudio), []);

  const index = Math.max(
    0,
    ECUADOR_TRACKS.findIndex((t) => t.id === audio.currentTrackId),
  );
  const track = ECUADOR_TRACKS[index];
  const playing = audio.anthemPlaying;
  const progress = index / Math.max(1, ECUADOR_TRACKS.length - 1);

  const play = (id: EcuadorTrackId) => {
    uiTick();
    historicalAudio.playTrack(id);
  };
  const step = (dir: 1 | -1) => {
    const n = ECUADOR_TRACKS.length;
    play(ECUADOR_TRACKS[(index + dir + n) % n].id);
  };
  const toggle = () => {
    uiConfirm();
    historicalAudio.toggleAnthem();
  };

  const half = Math.ceil(ECUADOR_TRACKS.length / 2);
  const sides = [
    { name: 'Lado A', tracks: ECUADOR_TRACKS.slice(0, half), offset: 0 },
    { name: 'Lado B', tracks: ECUADOR_TRACKS.slice(half), offset: half },
  ];

  return (
    <div className="cassette-player">
      <div className="cassette-deck">
        <div className="cassette-slot">
          <button
            key={track.id}
            type="button"
            className="cassette"
            data-playing={playing}
            style={{ '--shell': SHELL_COLOR[track.id] } as CSSProperties}
            onClick={toggle}
            aria-label={`${playing ? 'Pausar' : 'Reproducir'}: ${track.title}`}
            aria-pressed={playing}
          >
            <span className="cassette-screw is-tl" aria-hidden="true" />
            <span className="cassette-screw is-tr" aria-hidden="true" />
            <span className="cassette-screw is-bl" aria-hidden="true" />
            <span className="cassette-screw is-br" aria-hidden="true" />
            <span className="cassette-label">
              <span className="cassette-label-head">
                <span className="cassette-side">{index < half ? 'A' : 'B'}</span>
                <span className="cassette-title">{audio.licensedIndex >= 0 ? LICENSED_TRACKS[audio.licensedIndex].title : track.shortLabel}</span>
              </span>
              <span className="cassette-window">
                <Reel size={34 - progress * 16} />
                <span className="cassette-tape" aria-hidden="true" />
                <Reel size={18 + progress * 16} />
              </span>
              <span className="cassette-genre">{audio.licensedIndex >= 0 ? 'Marqués · demo' : track.genre}</span>
            </span>
            <span className="cassette-foot" aria-hidden="true" />
          </button>
        </div>

        <div className="cassette-keys" role="group" aria-label="Controles de la casetera">
          <button type="button" className="cassette-key" onClick={() => step(-1)} aria-label="Canción anterior">
            <SkipBack className="w-5 h-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`cassette-key is-main ${playing ? 'is-down' : ''}`}
            onClick={toggle}
            aria-label={playing ? 'Pausar' : 'Reproducir'}
          >
            {playing ? <Pause className="w-6 h-6" aria-hidden="true" /> : <Play className="w-6 h-6" aria-hidden="true" />}
          </button>
          <button type="button" className="cassette-key" onClick={() => step(1)} aria-label="Siguiente canción">
            <SkipForward className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="cassette-jcard">
        <p className="cassette-jcard-title">Música ecuatoriana · Vol. 1</p>
        <div className="cassette-jcard-sides">
        {sides.map((side) => (
          <div key={side.name} className="cassette-jcard-side">
            <p className="cassette-jcard-side-name">{side.name}</p>
            <ol>
              {side.tracks.map((t, i) => {
                const current = t.id === track.id;
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      className={`cassette-track ${current ? 'is-current' : ''}`}
                      onClick={() => (current ? toggle() : play(t.id))}
                      aria-current={current ? 'true' : undefined}
                    >
                      <span className="cassette-track-num">{side.offset + i + 1}</span>
                      <span className="cassette-track-text">
                        <span className="cassette-track-name">{t.shortLabel}</span>
                        <span className="cassette-track-genre">{t.genre}</span>
                      </span>
                      {current && playing && (
                        <span className="cassette-eq" aria-label="Sonando">
                          <i />
                          <i />
                          <i />
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
        {LICENSED_TRACKS.length > 0 && (
          <div className="cassette-jcard-side">
            <p className="cassette-jcard-side-name">Lado C · Marqués</p>
            <ol>
              {LICENSED_TRACKS.map((t, i) => {
                const current = audio.licensedIndex === i;
                return (
                  <li key={t.url}>
                    <button
                      type="button"
                      className={`cassette-track ${current ? 'is-current' : ''}`}
                      onClick={() => {
                        uiTick();
                        if (current) toggle();
                        else historicalAudio.playLicensedFile(i);
                      }}
                      aria-current={current ? 'true' : undefined}
                    >
                      <span className="cassette-track-num">{ECUADOR_TRACKS.length + i + 1}</span>
                      <span className="cassette-track-text">
                        <span className="cassette-track-name">{t.title}</span>
                        <span className="cassette-track-genre">Marqués · demo</span>
                      </span>
                      {current && playing && (
                        <span className="cassette-eq" aria-label="Sonando">
                          <i />
                          <i />
                          <i />
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
