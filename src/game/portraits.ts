import pAlfaro from '../../assets/images/p_alfaro.jpg';
import pBanquero from '../../assets/images/p_banquero.jpg';
import pDefensor from '../../assets/images/p_defensor.jpg';
import pFlores from '../../assets/images/p_flores.jpg';
import pGeneral70s from '../../assets/images/p_general70s.jpg';
import pHero from '../../assets/images/p_hero.jpg';
import pIndigena from '../../assets/images/p_indigena.jpg';
import pMadre from '../../assets/images/p_madre.jpg';
import pMandatario from '../../assets/images/p_mandatario.jpg';
import pMontalvo from '../../assets/images/p_montalvo.jpg';
import pMusico from '../../assets/images/p_musico.jpg';
import pObrero from '../../assets/images/p_obrero.jpg';
import pPeriodista from '../../assets/images/p_periodista.jpg';
import pShowman from '../../assets/images/p_showman.jpg';
import type { PortraitId } from './types';

export interface PortraitAsset {
  src: string;
  alt: string;
  frameBg: string;
}

export const PORTRAIT_ASSETS: Record<PortraitId, PortraitAsset> = {
  hero: { src: pHero, alt: 'Protagonista', frameBg: '#d97706' },
  flores: { src: pFlores, alt: 'General Republicano', frameBg: '#1e3a8a' },
  montalvo: { src: pMontalvo, alt: 'Pensador del Siglo XIX', frameBg: '#7f1d1d' },
  alfaro: { src: pAlfaro, alt: 'General Liberal', frameBg: '#b91c1c' },
  obrero: { src: pObrero, alt: 'Dirigente Obrero', frameBg: '#0f766e' },
  general70s: { src: pGeneral70s, alt: 'Comandante de los 70', frameBg: '#14532d' },
  showman: { src: pShowman, alt: 'Candidato Showman', frameBg: '#c2410c' },
  banquero: { src: pBanquero, alt: 'Operador Financiero', frameBg: '#881337' },
  mandatario: { src: pMandatario, alt: 'Mandatario', frameBg: '#047857' },
  indigena: { src: pIndigena, alt: 'Líder Comunitario', frameBg: '#9a3412' },
  periodista: { src: pPeriodista, alt: 'Periodista Independiente', frameBg: '#0369a1' },
  defensor: { src: pDefensor, alt: 'Defensor Comunitario', frameBg: '#4338ca' },
  musico: { src: pMusico, alt: 'Artista Cultural', frameBg: '#6d28d9' },
  madre: { src: pMadre, alt: 'Vocera de Memoria', frameBg: '#6b21a8' },
};
