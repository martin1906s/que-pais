export interface AchievementSpec {
  id: string;
  title: string;
  desc: string;
  reward: number;
  icon: 'trophy' | 'star' | 'gem' | 'shield' | 'flame' | 'zap' | 'award' | 'globe';
}

export const ACHIEVEMENTS: AchievementSpec[] = [
  { id: 'first_era', title: 'Primer Paso', desc: 'Completa tu primer capítulo', reward: 50, icon: 'star' },
  { id: 'gol_2001', title: '¡Sí se pudo!', desc: 'Anota el gol de la clasificación en el Atahualpa', reward: 100, icon: 'trophy' },
  { id: 'parry_master', title: 'Reflejos de Acero', desc: 'Devuelve un proyectil enemigo', reward: 60, icon: 'shield' },
  { id: 'combo_5', title: 'En Llamas', desc: 'Alcanza un combo x5 o superior', reward: 75, icon: 'flame' },
  { id: 'first_relic', title: 'Cazador de Historia', desc: 'Encuentra tu primera reliquia oculta', reward: 60, icon: 'gem' },
  { id: 'five_relics', title: 'Archivista Mayor', desc: 'Reúne 5 reliquias ocultas', reward: 120, icon: 'gem' },
  { id: 'endless_5', title: 'Imparable', desc: 'Llega a la oleada 5 en Plaza sin Fin', reward: 100, icon: 'zap' },
  { id: 'daily_win', title: 'Reto Cumplido', desc: 'Completa un Reto Diario', reward: 90, icon: 'award' },
  { id: 'ecuador_tour', title: 'De Costa a Cumbre', desc: 'Completa 10 capítulos distintos', reward: 150, icon: 'globe' },
];
