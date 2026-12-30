import type { EraDefinition } from './types';
import { MEMORIA_ACTUAL_ERAS } from './eras/memoriaActual';
import { PETROLEO_CRISIS_ERAS } from './eras/petroleoCrisis';
import { REPUBLICA_ERAS } from './eras/republica';

export { ERA_GROUPS, type EraGroupMeta } from './eras/chapters';

export const ERAS: EraDefinition[] = [
  ...REPUBLICA_ERAS,
  ...PETROLEO_CRISIS_ERAS,
  ...MEMORIA_ACTUAL_ERAS,
];
