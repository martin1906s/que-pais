import type { PortraitId } from './types';

export interface PortraitAsset {
  src: string;
  alt: string;
  frameBg: string;
}

export const PORTRAIT_ASSETS: Record<PortraitId, PortraitAsset> = {
  hero: {
    src: '/src/assets/images/portrait_hero_ecuatoriano_1797453624510.jpg',
    alt: 'Protagonista Ecuatoriano',
    frameBg: '#f4c430',
  },
  general: {
    src: '/src/assets/images/portrait_alfaro_general_1797453624670.jpg',
    alt: 'Líder Histórico Republicano',
    frameBg: '#d62828',
  },
  abdala: {
    src: '/src/assets/images/portrait_abdala_showman_1797453627339.jpg',
    alt: 'Abdalá el Showman Político',
    frameBg: '#f97316',
  },
  politico: {
    src: '/src/assets/images/portrait_politico_palacio_1797453626008.jpg',
    alt: 'Mandatario Ecuatoriano',
    frameBg: '#1d4ed8',
  },
  periodista: {
    src: '/src/assets/images/portrait_periodista_ciudadana_1797453626981.jpg',
    alt: 'Periodista y Defensora Ciudadana',
    frameBg: '#16a34a',
  },
  banquero: {
    src: '/src/assets/images/portrait_banquero_corrupto_1797453628911.jpg',
    alt: 'Banquero y Operador Político',
    frameBg: '#991b1b',
  },
};
