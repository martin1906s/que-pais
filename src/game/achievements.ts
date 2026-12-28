import achievementsData from '../../content/achievements.json';

export interface AchievementSpec {
  id: string;
  title: string;
  desc: string;
  reward: number;
  icon: 'trophy' | 'star' | 'gem' | 'shield' | 'flame' | 'zap' | 'award' | 'globe';
}

export const ACHIEVEMENTS: AchievementSpec[] = achievementsData as AchievementSpec[];
