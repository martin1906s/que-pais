import type { EraGroupId } from '../types';

export interface EraGroupMeta {
  id: EraGroupId;
  title: string;
  span: string;
  tagline: string;
  accentHex: string;
}

export const ERA_GROUPS: EraGroupMeta[] = [
  {
    id: 'republica_1830_1922',
    title: 'República, Tren y Lucha Obrera',
    span: '1830 — 1922',
    tagline: 'Del acta fundacional y García Moreno al tren de Alfaro y las Cruces sobre el Agua.',
    accentHex: '#1D4ED8',
  },
  {
    id: 'petroleo_crisis_1972_2000',
    title: 'Petróleo, Resistencia y Feriado',
    span: '1972 — 2000',
    tagline: 'Lago Agrio, la Laguna de la Memoria, Abdalón Búcaro y el Feriado Bancario.',
    accentHex: '#CA8A04',
  },
  {
    id: 'memoria_lucha_2010_2022',
    title: 'Estallidos, Paros y Memoria',
    span: '2010 — 2022',
    tagline: 'El 30-S, Voz Libre en la frontera, el Paro de Octubre y las vigilias por la justicia.',
    accentHex: '#EA580C',
  },
  {
    id: 'ecuador_actual_2024_2025',
    title: 'Crónicas Contemporáneas',
    span: '2024 — 2025',
    tagline: 'Canal X en Vivo en vivo, QuitoRock y LolaBumBum, y justicia por los 4 niños de Puerto Sur.',
    accentHex: '#D62828',
  },
];
