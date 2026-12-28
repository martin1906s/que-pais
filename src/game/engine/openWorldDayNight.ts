import * as THREE from 'three';
import type { WorldRegion } from './openWorldLayout';

export interface DayNightState {
  /** Hour in 0..24 (e.g. 10.5 = 10:30 AM) */
  hour: number;
  /** 0 = bright day, 1 = deep night */
  nightFactor: number;
  label: string;
  clockText: string;
  skyColor: THREE.Color;
  fogColor: THREE.Color;
  sunIntensity: number;
  hemiIntensity: number;
  sunElevation: number;
  raining: boolean;
  weatherText: string;
}

const SKY_DAY = new THREE.Color(0x6fb7f0);
const SKY_DUSK = new THREE.Color(0xe97b4c);
const SKY_NIGHT = new THREE.Color(0x0b1530);

const FOG_DAY = new THREE.Color(0xbcd9f2);
const FOG_DUSK = new THREE.Color(0xc97b5d);
const FOG_NIGHT = new THREE.Color(0x0d1834);
const RAIN_SKY = new THREE.Color(0x475569);
const RAIN_FOG = new THREE.Color(0x64748b);

// Reusable scratch colors to avoid per-frame GC pressure
const _skyScratch = new THREE.Color();
const _fogScratch = new THREE.Color();

/**
 * Pure deterministic calculator for Ecuador open-world day/night lighting & regional weather.
 */
export function evaluateDayNight(hourRaw: number, region: WorldRegion, weatherSeed = 0): DayNightState {
  const hour = ((hourRaw % 24) + 24) % 24;
  const h = Math.floor(hour);
  const m = Math.floor((hour - h) * 60);
  const clockText = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

  // Sun curve: peaks at 12:00, horizon at 6:00 and 18:00
  const sunAngle = ((hour - 6) / 12) * Math.PI;
  const sunSin = Math.sin(sunAngle); // +1 at noon, -1 at midnight
  const nightFactor = THREE.MathUtils.clamp((-sunSin + 0.15) / 0.65, 0, 1);

  // Dusk / dawn warmth near 6:00 and 18:00
  const twilight = Math.exp(-Math.pow(sunSin / 0.28, 2));

  const skyColor = _skyScratch.copy(SKY_DAY).lerp(SKY_NIGHT, nightFactor).lerp(SKY_DUSK, twilight * 0.65);
  const fogColor = _fogScratch.copy(FOG_DAY).lerp(FOG_NIGHT, nightFactor).lerp(FOG_DUSK, twilight * 0.55);

  const label =
    hour >= 5.5 && hour < 8.5
      ? 'Amanecer'
      : hour >= 8.5 && hour < 17
        ? 'Día'
        : hour >= 17 && hour < 19.5
          ? 'Atardecer'
          : 'Noche';

  // Regional weather modulation (Amazonia & Sierra afternoon showers, Costa humid breeze)
  const wave = Math.sin(weatherSeed * 0.08 + hour * 0.6);
  const raining =
    (region === 'amazonia' && wave > -0.15) ||
    (region === 'sierra' && hour >= 14 && hour <= 18 && wave > 0.35) ||
    (region === 'costa' && wave > 0.65);

  if (raining) {
    skyColor.lerp(RAIN_SKY, 0.35);
    fogColor.lerp(RAIN_FOG, 0.35);
  }

  const weatherText = raining
    ? region === 'amazonia'
      ? 'Lluvia Tropical'
      : 'Llovizna Andina'
    : region === 'galapagos'
      ? 'Brisa Insular'
      : region === 'costa'
        ? 'Calor Costeño'
        : 'Cielo Despejado';

  const sunIntensity = THREE.MathUtils.lerp(1.55, 0.22, nightFactor) * (raining ? 0.78 : 1);
  const hemiIntensity = THREE.MathUtils.lerp(0.95, 0.36, nightFactor);
  const sunElevation = Math.max(0.14, sunSin * 1.15);

  return {
    hour,
    nightFactor,
    label,
    clockText,
    skyColor,
    fogColor,
    sunIntensity,
    hemiIntensity,
    sunElevation,
    raining,
    weatherText,
  };
}
