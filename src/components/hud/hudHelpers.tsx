import type { HudSnapshot } from '../../game/types';

export const BRIEFING_SHOW_MS = 4200;
export const BRIEFING_LEAVE_MS = 280;

export type PhotoFilterId = 'none' | 'andino' | 'neon' | 'retro';

export function getPhotoFilterCss(filter: PhotoFilterId): string {
  switch (filter) {
    case 'andino':
      return 'contrast(1.12) saturate(1.25) sepia(0.18)';
    case 'neon':
      return 'contrast(1.2) saturate(1.45) hue-rotate(-14deg)';
    case 'retro':
      return 'contrast(1.06) sepia(0.35) saturate(0.85)';
    default:
      return 'none';
  }
}

export function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`hud-heart ${filled ? 'is-full' : ''}`} aria-hidden="true">
      <path
        d="M12 21 4.2 13.8C2.1 11.7 2.1 8.2 4.3 6.1c2-2 5.3-1.8 7.2.4l.5.6.5-.6c1.9-2.2 5.2-2.4 7.2-.4 2.2 2.1 2.2 5.6.1 7.7L12 21z"
        fill={filled ? 'var(--ec-red)' : 'rgba(255,255,255,0.14)'}
        stroke={filled ? '#111' : 'rgba(255,255,255,0.55)'}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function getLiveMissionHint(hud: HudSnapshot): string {
  if (hud.isFreeRoam) return 'Turismo Libre · Explora el lugar o toma fotos';
  if (hud.isEndless) return 'Sobrevive oleadas · Usa VOZ, PIQUE y tu ULTI';

  const done = hud.objectivesTotal > 0 && hud.objectivesCollected >= hud.objectivesTotal;
  const count = hud.objectivesTotal > 0 ? ` (${hud.objectivesCollected}/${hud.objectivesTotal})` : '';

  switch (hud.missionMode) {
    case 'partido_gol_2001':
      if (hud.soccerScoreText?.includes('1 - 1')) return '¡GOL HISTÓRICO! Disfruta la celebración';
      return hud.nearBall
        ? '¡Balón pegado! Apunta al arco y toca PATEAR'
        : 'Corre hacia el balón y llévalo al arco rival';
    case 'marcha_olimpica':
      return 'Cruza los arcos en orden · Esquiva conos · Toca RITMO';
    case 'ciclismo_cumbre':
      return 'Sigue los arcos · Esquiva charcos · Usa turbos rosa';
    case 'defender_zona':
      return hud.zoneProgress >= 1
        ? '¡Zona asegurada! Habla con el líder (diamante dorado)'
        : `Quédate dentro del círculo y repele guardias (${Math.round(hud.zoneProgress * 100)}%)`;
    case 'escolta_pueblo':
      return done
        ? '¡Marcha completada! Habla con el líder'
        : `Acércate a los ciudadanos y toca USAR${count}`;
    case 'sabotaje_corrupcion':
      return done
        ? '¡Misión lista! Habla con el líder'
        : `Desmantela los puntos corruptos con VOZ / USAR${count}`;
    case 'sigilo_archivo':
      return done
        ? '¡Archivos listos! Habla con el líder'
        : `Evita los conos rojos · Recoge archivos${count}`;
    case 'tertulia_vasija_1950': {
      if (done) return '¡Estreno en la madrugada! Habla con Oswaldo Guayasamín';
      const stepLabels = [
        '1/6 · Acércate al caballete «El Origen» y toca USAR',
        '2/6 · Ve a la biblioteca (Jorge Carrera Andrade) y escribe la Estrofa I',
        '3/6 · Mesa bohemia (Hugo Alemán) · Inspira la Estrofa II',
        '4/6 · Rincón del barro (Jaime Valencia) · Inspira la Estrofa III',
        '5/6 · Ventanal a la Basílica (Jorge E. Adoum) · Inspira la Estrofa IV',
        '6/6 · Frente a la Vasija · Marca el ritmo del Danzante con guitarra',
      ];
      return stepLabels[Math.min(hud.objectivesCollected, stepLabels.length - 1)];
    }
    case 'diablada_ritmo':
      return done
        ? '¡Comparsas encendidas! Habla con el Maestro Caretero'
        : `Esquiva a los diablos y marca el ritmo en los altares${count}`;
    case 'ecuavoley_arcade':
      return hud.arcadeScoreText
        ? `${hud.arcadeScoreText} · Ve al aro y toca USAR o SALTAR`
        : 'Muévete al aro de caída y toca USAR para colocar la bola';
    case 'coches_madera':
      return 'Pisa las rampas doradas de turbo y llega en el podio (Top 3)';
    case 'transmision_ritmo':
      return done
        ? '¡Reto superado! Habla con el líder'
        : `Ve a cada punto y toca justo en la zona verde${count}`;
    case 'escape_ciudad':
      return 'Pisa los turbos y llega al portal antes de que acabe el tiempo';
    case 'oleada_resistencia':
    case 'infinito_plaza':
      return hud.waveInfo
        ? `Aturde enemigos con VOZ · Salta la onda roja (Oleada ${hud.waveInfo.current}/${hud.waveInfo.total})`
        : 'Aturde a los enemigos con VOZ y salta la onda roja';
    case 'relevo_mensajero':
      return done
        ? '¡Relevo completo! Habla con el líder'
        : `Atraviesa los aros luminosos siguiendo la flecha${count}`;
    case 'encender_protesta':
      return done
        ? '¡Listo! Habla con el líder (diamante dorado)'
        : `Acércate y mantén pulsado USAR en cada punto${count}`;
    case 'marcha_recoleccion':
    default:
      return done
        ? '¡Objetivo listo! Habla con el líder (diamante dorado)'
        : `Sigue la flecha amarilla y recoge objetivos${count}`;
  }
}
