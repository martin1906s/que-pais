import { BookMarked, Car, Flame, Gem, Pencil, Star, Trophy, Volleyball, X, type LucideIcon } from 'lucide-react';
import { ACHIEVEMENTS } from '../game/achievements';
import { ERAS } from '../game/eras';
import { getPlayerName } from '../game/rules';
import { ECUADOR_PETS, getSkinById } from '../game/skinsAndShop';
import type { SaveProgress, SkinSpec } from '../game/types';
import { Modal } from './ui';

interface PassportModalProps {
  open: boolean;
  save: SaveProgress;
  onEdit: () => void;
  onClose: () => void;
}

export function getEcuadorRank(completedCount: number, totalStars: number): {
  title: string;
  subtitle: string;
  color: string;
} {
  if (completedCount >= 24 || totalStars >= 55) {
    return { title: 'Leyenda Tricolor', subtitle: 'Embajador máximo de la historia del Ecuador', color: '#b8860b' };
  }
  if (completedCount >= 12 || totalStars >= 28) {
    return { title: 'Cronista Nacional', subtitle: 'Recorre Costa, Sierra, Amazonía y Galápagos', color: '#034ea2' };
  }
  if (completedCount >= 4 || totalStars >= 10) {
    return { title: 'Chulla Viajero', subtitle: 'Conoce bien las plazas, leyendas y tradiciones', color: '#1f7a3f' };
  }
  return { title: 'Turista Curioso', subtitle: 'Iniciando el viaje por las 4 regiones', color: '#c2410c' };
}

const hex = (n: number | undefined, fallback: string) =>
  n === undefined ? fallback : `#${n.toString(16).padStart(6, '0')}`;

/** Foto carné del personaje equipado, dibujada en bloques como el juego. */
export function PassportPhoto({ skin, bg = '#dfe8f2' }: { skin: SkinSpec; bg?: string }) {
  const look = skin.look;
  const skinTone = hex(look.skinColor, '#dea982');
  const coat = hex(look.coatColor, skin.swatchHex);
  const shirt = hex(look.shirtColor, '#fdf6e3');
  const hat = look.hatStyle === 'none' ? hex(look.hairColor, '#2b1d14') : hex(look.hatColor, '#2b1d14');
  const brim = look.hatStyle === 'panama' || look.hatStyle === 'sombrero_alfaro' || look.hatStyle === 'andino';
  return (
    <svg viewBox="0 0 60 76" className="pp-photo-svg" aria-hidden="true">
      <rect width="60" height="76" fill={bg} />
      <rect x="8" y="52" width="44" height="24" fill={coat} />
      <path d="M24 52 L30 62 L36 52 Z" fill={shirt} />
      <rect x="26" y="46" width="8" height="7" fill={skinTone} />
      <rect x="17" y="20" width="26" height="28" rx="2" fill={skinTone} />
      <rect x="23" y="31" width="4" height="4" fill="#111" />
      <rect x="33" y="31" width="4" height="4" fill="#111" />
      <rect x="25" y="40" width="10" height="2" fill="#7a3b2a" />
      {brim && <rect x="9" y="19" width="42" height="4" fill={hat} />}
      <rect x="16" y={brim ? 9 : 15} width="28" height={brim ? 11 : 8} rx="1" fill={hat} />
    </svg>
  );
}

/** Texto en formato de zona de lectura mecánica (MRZ): mayúsculas, sin tildes, «<» de relleno. */
function mrz(text: string, length: number) {
  const clean = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '<');
  return (clean + '<'.repeat(length)).slice(0, length);
}

interface StampDef {
  icon: LucideIcon;
  label: string;
  value: string;
  ink: string;
  earned: boolean;
  shape: 'round' | 'rect';
}

/** Pasaporte del jugador: tapa que se abre, hoja de datos y página de sellos. */
export function PassportModal({ open, save, onEdit, onClose }: PassportModalProps) {
  const completedCount = save.completedEras.length;
  const totalStars = Object.values(save.eraStars).reduce((a, b) => a + b, 0);
  const maxStars = ERAS.length * 3;
  const rank = getEcuadorRank(completedCount, totalStars);
  const skin = getSkinById(save.selectedSkinId);
  const pet = ECUADOR_PETS.find((p) => p.id === save.selectedPetId);
  const name = getPlayerName(save);
  const docNumber = `QP${String(100000 + completedCount * 3571 + totalStars * 97 + save.bestScore).slice(-7)}`;

  const stamps: StampDef[] = [
    { icon: BookMarked, label: 'Estampas', value: `${completedCount}/${ERAS.length}`, ink: '#034ea2', earned: completedCount > 0, shape: 'round' },
    { icon: Star, label: 'Estrellas', value: `${totalStars}/${maxStars}`, ink: '#b8860b', earned: totalStars > 0, shape: 'rect' },
    { icon: Gem, label: 'Reliquias', value: `${save.foundRelics.length}/${ERAS.length}`, ink: '#0e7490', earned: save.foundRelics.length > 0, shape: 'rect' },
    { icon: Volleyball, label: 'Ecuavóley', value: `${save.ecuavoleyWins} vict.`, ink: '#1f7a3f', earned: save.ecuavoleyWins > 0, shape: 'round' },
    { icon: Trophy, label: 'Coches', value: save.cochesBestPlace ? `${save.cochesBestPlace}.º lugar` : 'Sin podio', ink: '#ed1c24', earned: Boolean(save.cochesBestPlace), shape: 'round' },
    { icon: Flame, label: 'Racha · Logros', value: `${save.loginStreak}d · ${save.unlockedAchievements.length}/${ACHIEVEMENTS.length}`, ink: '#7b2cbf', earned: save.loginStreak > 0 || save.unlockedAchievements.length > 0, shape: 'rect' },
  ];

  const fields: Array<[string, string, boolean?]> = [
    ['Nombre', name],
    ['Provincia', save.playerProvince],
    ['Traje', skin.name],
    ['Nacionalidad', 'Ecuatoriana de corazón', true],
    ['Mascota', pet ? pet.name : 'Ninguna'],
    ['Coche', `N.º ${save.kartNumber}`],
    ['Récord', save.bestScore.toLocaleString('es-EC')],
  ];

  return (
    <Modal open={open} onClose={onClose} title="Pasaporte" size="lg" bare className="pp-modal">
      <div className="pp-book">
        <button type="button" className="pp-close" onClick={onClose} aria-label="Cerrar pasaporte" autoFocus>
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
        <div className="pp-cover" aria-hidden="true">
          <span className="pp-cover-text">República del Ecuador</span>
          <span className="pp-emblem">
            <svg viewBox="0 0 64 64">
              <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeWidth="2.5" />
              <circle cx="32" cy="20" r="6" fill="currentColor" />
              <path d="M10 46 L24 28 L32 38 L40 26 L54 46 Z" fill="currentColor" />
              <path d="M14 50 H50" stroke="currentColor" strokeWidth="2.5" />
            </svg>
          </span>
          <span className="pp-cover-title">Pasaporte</span>
          <span className="pp-cover-sub">¡Qué País!</span>
        </div>

        <section className="pp-page pp-data" aria-label="Hoja de datos">
          <header className="pp-data-head">
            <span>
              <span className="pp-data-country">República del Ecuador</span>
              <span className="pp-data-doc">Pasaporte de juego · Tipo P · ECU</span>
            </span>
            <span className="pp-data-num">{docNumber}</span>
          </header>

          <div className="pp-data-body">
            <div className="flex flex-col items-center gap-2 shrink-0">
              <div className="pp-photo">
                <PassportPhoto skin={skin} bg={save.photoBg} />
                <span className="pp-holo" aria-hidden="true" />
              </div>
              <button type="button" className="pp-edit" onClick={onEdit}>
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" /> Editar
              </button>
            </div>
            <dl className="pp-fields">
              <div className="pp-rank pp-wide">
                <dt>Rango</dt>
                <dd style={{ color: rank.color }}>{rank.title}</dd>
              </div>
              {fields.map(([k, v, wide]) => (
                <div key={k} className={wide ? 'pp-wide' : undefined}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <p className="pp-signature">
            <span className="pp-signature-ink">{name}</span>
            <span className="pp-signature-label">Firma del titular · No válido para viajar 😉</span>
          </p>

          <div className="pp-mrz" aria-hidden="true">
            <span>{mrz(`P<ECU${name}<<${save.playerProvince}`, 40)}</span>
            <span>{mrz(`${docNumber}ECU${completedCount}E${totalStars}S${save.foundRelics.length}R`, 40)}</span>
          </div>
        </section>

        <section className="pp-page pp-visas" aria-label="Sellos de viaje">
          <header className="pp-visas-head">
            <span>Sellos de viaje</span>
            <span className="pp-visas-count">
              {completedCount}/{ERAS.length} lugares
            </span>
          </header>
          <div
            className="pp-visas-bar"
            role="progressbar"
            aria-label="Lugares visitados"
            aria-valuemin={0}
            aria-valuemax={ERAS.length}
            aria-valuenow={completedCount}
          >
            <span style={{ width: `${(completedCount / ERAS.length) * 100}%` }} />
          </div>
          <p className="pp-visas-sub">{rank.subtitle}</p>
          <ul className="pp-stamps">
            {stamps.map((s, i) => (
              <li
                key={s.label}
                className={`pp-stamp is-${s.shape} ${s.earned ? '' : 'is-pending'}`}
                style={{ color: s.ink, ['--tilt' as string]: `${[-7, 5, -3, 8, -5, 3][i]}deg` }}
              >
                <s.icon className="w-5 h-5" aria-hidden="true" />
                <span className="pp-stamp-value">{s.value}</span>
                <span className="pp-stamp-label">{s.label}</span>
              </li>
            ))}
          </ul>
          <p className="pp-visas-foot">
            <Car className="w-3.5 h-3.5" aria-hidden="true" /> Válido en Costa, Sierra, Amazonía y Galápagos
          </p>
        </section>
      </div>
    </Modal>
  );
}
