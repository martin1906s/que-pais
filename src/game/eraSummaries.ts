import eraSummariesData from '../../content/era-summaries.json';
import type { EraDetailedSummary } from './types';

export const ERA_DETAILED_SUMMARIES: Record<string, EraDetailedSummary> =
  eraSummariesData as Record<string, EraDetailedSummary>;
