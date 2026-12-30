import { INFORMANT_POS, LEADER_POS } from '../rules';
import type { EraDefinition, GamePhase } from '../types';
import type { ObjectiveActor, RoleNpcActor } from './engineTypes';

export interface NearbyPromptInput {
  phase: GamePhase;
  hasDialogue: boolean;
  hasCutscene: boolean;
  isFreeRoam: boolean;
  freeRoamPeoplePrompt: string | null;
  era: EraDefinition;
  px: number;
  pz: number;
  hasOutdoorProps: boolean;
  foodStallCooldown: number;
  foodPos: { x: number; z: number };
  espumillaCooldown: number;
  espumillaPos: { x: number; z: number };
  musiciansCooldown: number;
  musiciansPos: { x: number; z: number };
  hydrantCooldown: number;
  hydrantPos: { x: number; z: number };
  fireworksCooldown: number;
  fireworksPos: { x: number; z: number };
  easterEggFound: boolean;
  easterEggPos: { x: number; z: number };
  hasPetRig: boolean;
  petPetCooldown: number;
  petX: number;
  petZ: number;
  objectives: ObjectiveActor[];
  roleNpcs: RoleNpcActor[];
  targetDist: (spec: { x: number; z: number; y?: number }) => number;
}

export function computeNearbyPrompt(s: NearbyPromptInput): string | null {
  if (s.phase !== 'playing' || s.hasDialogue || s.hasCutscene) return null;
  if (s.isFreeRoam) return s.freeRoamPeoplePrompt;

  const { era, px, pz } = s;
  if (
    era.missionMode === 'partido_gol_2001' ||
    era.missionMode === 'marcha_olimpica' ||
    era.missionMode === 'ciclismo_cumbre' ||
    era.missionMode === 'coches_madera' ||
    era.missionMode === 'ecuavoley_arcade'
  ) {
    return null;
  }

  if (s.hasOutdoorProps && s.foodStallCooldown <= 0 && Math.hypot(px - s.foodPos.x, pz - s.foodPos.z) < 3.5) {
    return 'Probar Comida Típica · +1 Vida';
  }
  if (s.hasOutdoorProps && s.espumillaCooldown <= 0 && Math.hypot(px - s.espumillaPos.x, pz - s.espumillaPos.z) < 3.5) {
    return 'Probar Espumilla · Súper Velocidad';
  }
  if (s.hasOutdoorProps && s.musiciansCooldown <= 0 && Math.hypot(px - s.musiciansPos.x, pz - s.musiciansPos.z) < 3.6) {
    return 'Escuchar Músicos · Reclutar Vecinos';
  }
  if (s.hasOutdoorProps && s.hydrantCooldown <= 0 && Math.hypot(px - s.hydrantPos.x, pz - s.hydrantPos.z) < 3.4) {
    return 'Abrir Hidrante · Mojar Guardias';
  }
  if (s.hasOutdoorProps && s.fireworksCooldown <= 0 && Math.hypot(px - s.fireworksPos.x, pz - s.fireworksPos.z) < 3.4) {
    return 'Encender Camaretas · Distraer Guardias';
  }
  if (s.hasOutdoorProps && !s.easterEggFound && Math.hypot(px - s.easterEggPos.x, pz - s.easterEggPos.z) < 3.2) {
    return 'Explorar Secreto Ecuatoriano · +$35';
  }
  if (s.hasPetRig && s.petPetCooldown <= 0 && Math.hypot(px - s.petX, pz - s.petZ) < 2.9) {
    return 'Acariciar a tu Mascota · ♥';
  }

  if (era.missionMode === 'tertulia_vasija_1950') {
    const nextStep = s.objectives.find((o) => !o.collected);
    if (nextStep && Math.hypot(px - nextStep.spec.x, pz - nextStep.spec.z) < 3.6) {
      if (nextStep.spec.id === 'vasija_1_cuadro') return 'Contemplar · Cuadro «El Origen»';
      if (nextStep.spec.id === 'vasija_6_danzante') return 'Tocar · Danzante con Guitarra';
      return `Escribir · ${nextStep.spec.label}`;
    }
  } else if (era.missionMode === 'encender_protesta') {
    for (const obj of s.objectives) {
      if (!obj.collected && s.targetDist(obj.spec) < 3.0) {
        return `Mantén · ${obj.spec.label}`;
      }
    }
  } else if (era.missionMode === 'transmision_ritmo' || era.missionMode === 'diablada_ritmo') {
    for (const obj of s.objectives) {
      if (!obj.collected && s.targetDist(obj.spec) < 3.4) {
        return era.missionMode === 'diablada_ritmo'
          ? `Ritmo · ${obj.spec.label}`
          : `Calibrar · ${obj.spec.label}`;
      }
    }
  } else if (era.missionMode === 'sabotaje_corrupcion') {
    for (const obj of s.objectives) {
      if (!obj.collected && s.targetDist(obj.spec) < 3.6) {
        return `Desmantelar · ${obj.spec.label} (${obj.hp})`;
      }
    }
  }

  if (Math.hypot(px - LEADER_POS.x, pz - LEADER_POS.z) < 3.6) {
    const done = s.objectives.every((o) => o.collected);
    return done ? `Decidir · ${era.leaderName}` : `Hablar · ${era.leaderName}`;
  }
  if (Math.hypot(px - INFORMANT_POS.x, pz - INFORMANT_POS.z) < 3.3) {
    return `Hablar · ${era.informantName}`;
  }
  for (const npc of s.roleNpcs) {
    if (npc.cooldown <= 0 && Math.hypot(px - npc.x, pz - npc.z) < 2.8) {
      return npc.label;
    }
  }
  return null;
}
