import * as THREE from 'three';
import type { DayNightState } from './openWorldDayNight';
import { CAUSEWAY, ISLAND } from './openWorldLayout';

const DEEP_PACIFIC_HEX = 0x06314f;
const TROPICAL_TURQUOISE_HEX = 0x14b8a6;

const SUN_DAY_COLOR = new THREE.Color(0xfff4c2);
const SUN_DUSK_COLOR = new THREE.Color(0xff8c42);
const MOON_GLINT_COLOR = new THREE.Color(0xdbeafe);

const DEFAULT_FOG_DENSITY = 0.00095;

const OCEAN_VERTEX_SHADER = /* glsl */ `
uniform float uTime;
uniform float uStormFactor;

varying vec3 vWorldPos;
varying vec3 vViewVec;
varying float vWaveHeight;
varying float vShoreDist;

// Analytical distance to Ecuador mainland coast, Galápagos island, and causeway
float coastalDistance(vec2 p) {
  float coast = -900.0 + sin(p.y * 0.006) * 60.0;
  float dCoast = max(0.0, coast - p.x);

  vec2 islandCenter = vec2(${ISLAND.x.toFixed(1)}, ${ISLAND.z.toFixed(1)});
  float dIsland = max(0.0, length(p - islandCenter) - ${ISLAND.radius.toFixed(1)});

  float cx = clamp(p.x, ${CAUSEWAY.minX.toFixed(1)}, ${CAUSEWAY.maxX.toFixed(1)});
  float dCauseway = max(0.0, length(p - vec2(cx, ${CAUSEWAY.z.toFixed(1)})) - ${CAUSEWAY.halfWidth.toFixed(1)});

  return min(dCoast, min(dIsland, dCauseway));
}

void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vec2 xz = worldPos.xz;

  // Dampen vertical swell right against the shoreline to prevent beach clipping
  float shoreDist = coastalDistance(xz);
  float shoreDamp = smoothstep(0.0, 32.0, shoreDist);
  float ampScale = mix(1.0, 2.25, uStormFactor) * shoreDamp;
  float t = uTime;

  // Multi-frequency Gerstner-inspired directional wave displacement
  float p1 = dot(xz, vec2(0.055, 0.022)) + t * 1.15;
  float p2 = dot(xz, vec2(-0.032, 0.074)) + t * 1.55;
  float p3 = dot(xz, vec2(0.115, -0.088)) + t * 2.25;

  float h1 = sin(p1) * 0.20;
  float h2 = sin(p2) * 0.13;
  float h3 = sin(p3) * 0.06;

  // Subtle horizontal Gerstner crest pinch
  worldPos.x += (cos(p1) * 0.12 - cos(p2) * 0.07) * ampScale;
  worldPos.z += (cos(p1) * 0.05 + cos(p2) * 0.11) * ampScale;

  float disp = (h1 + h2 + h3) * ampScale;
  worldPos.y += disp;

  vWorldPos = worldPos.xyz;
  vViewVec = cameraPosition - worldPos.xyz;
  vWaveHeight = disp;
  vShoreDist = shoreDist;

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const OCEAN_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

uniform float uTime;
uniform float uStormFactor;
uniform float uNightFactor;
uniform vec3 uDeepColor;
uniform vec3 uShallowColor;
uniform vec3 uSkyColor;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunStrength;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec2 uBoatPos;
uniform float uBoatSpeed;

varying vec3 vWorldPos;
varying vec3 vViewVec;
varying float vWaveHeight;
varying float vShoreDist;

// Fast procedural dual-scrolling wave normal (zero texture fetches)
vec3 computeWaveNormal(vec2 p, float t, float storm, float distFade) {
  float chop = mix(1.0, 1.85, storm);

  // Layer A: primary ocean swell scrolling NE-SW
  vec2 pA = p + vec2(t * 1.35, t * 0.72);
  float a1 = dot(pA, vec2(0.19, 0.08)) + t * 0.9;
  float a2 = dot(pA, vec2(-0.11, 0.24)) - t * 1.3;
  float a3 = dot(pA, vec2(0.41, -0.33)) + t * 2.1;

  // Analytical partial derivatives dH/dx and dH/dz
  float dHx = cos(a1) * 0.19 * 0.34 - cos(a2) * 0.11 * 0.26 + cos(a3) * 0.41 * 0.11;
  float dHz = cos(a1) * 0.08 * 0.34 + cos(a2) * 0.24 * 0.26 - cos(a3) * 0.33 * 0.11;

  // Layer B: secondary cross-chop scrolling NW-SE (skipped at far horizon)
  if (distFade >= 0.05) {
    vec2 pB = p + vec2(-t * 0.95, t * 1.18);
    float b1 = dot(pB, vec2(0.27, -0.17)) + t * 1.65;
    float b2 = dot(pB, vec2(-0.36, -0.29)) + t * 2.45;
    float b3 = dot(pB, vec2(0.62, 0.51)) - t * 3.10;

    dHx += cos(b1) * 0.27 * 0.22 - cos(b2) * 0.36 * 0.14 + cos(b3) * 0.62 * 0.06;
    dHz += -cos(b1) * 0.17 * 0.22 - cos(b2) * 0.29 * 0.14 + cos(b3) * 0.51 * 0.06;
  }

  return normalize(vec3(-dHx * chop, 1.0, -dHz * chop));
}

void main() {
  vec2 xz = vWorldPos.xz;
  float viewDist = length(vViewVec);
  vec3 V = vViewVec / max(viewDist, 0.0001);

  // Attenuate high-frequency normal jitter in the far distance to prevent horizon aliasing
  float distFade = 1.0 - smoothstep(140.0, 950.0, viewDist);
  vec3 rawN = computeWaveNormal(xz, uTime, uStormFactor, distFade);
  vec3 N = normalize(mix(vec3(0.0, 1.0, 0.0), rawN, 0.35 + 0.65 * distFade));

  // Shoreline proximity & shallow tropical turquoise transition (computed per-vertex)
  float shoreDist = vShoreDist;
  float shallowFactor = 1.0 - smoothstep(0.0, 90.0, shoreDist);

  // Subtle subsurface scattering tint on sunlit wave crests
  vec3 L = normalize(uSunDir);
  float crestScatter = clamp((vWaveHeight + 0.12) * 1.4, 0.0, 1.0) * (1.0 - uNightFactor * 0.8);
  vec3 baseWater = mix(uDeepColor, uShallowColor, clamp(shallowFactor * 0.88 + crestScatter * 0.22, 0.0, 1.0));

  // Darken water body naturally at night and slightly mute during storms
  float dayLuminance = mix(1.0, 0.24, uNightFactor) * mix(1.0, 0.78, uStormFactor);
  baseWater *= dayLuminance;

  // Schlick Fresnel reflection blending water body with live sky color
  float ndotv = max(dot(N, V), 0.0);
  float f1 = 1.0 - ndotv;
  float f2 = f1 * f1;
  float fresnel = 0.04 + 0.96 * (f2 * f2);
  fresnel = clamp(fresnel * mix(0.92, 0.75, uStormFactor), 0.04, 0.94);

  vec3 skyReflect = mix(uSkyColor, uFogColor, 0.25);
  vec3 col = mix(baseWater, skyReflect, fresnel);

  // Crisp sun specular sparkle & sun-path glint (golden at sunset, silver at night)
  vec3 H = normalize(L + V);
  float ndoth = max(dot(N, H), 0.0);
  float sunHorizonFade = smoothstep(0.01, 0.12, L.y);
  float sheen = pow(ndoth, 42.0) * 0.34;
  float sparkle = pow(ndoth, 280.0) * 2.35;
  col += uSunColor * (sheen + sparkle) * uSunStrength * sunHorizonFade;

  // Animated shoreline surf foam where coastal distance is shallow
  float foamNoise =
    sin(xz.x * 0.28 + xz.y * 0.19 + uTime * 1.9) * 0.5 +
    cos(xz.x * 0.47 - xz.y * 0.37 - uTime * 2.3) * 0.5;
  float shoreBand = 1.0 - smoothstep(0.0, 20.0, shoreDist);
  float surfWave = sin(shoreDist * 0.75 - uTime * 2.7 + foamNoise * 2.2);
  float surfLine = smoothstep(0.25, 0.88, surfWave) * shoreBand;
  float innerEdge = 1.0 - smoothstep(0.0, 4.5, shoreDist + foamNoise * 1.4);
  float shoreFoam = clamp(max(surfLine * 0.78, innerEdge * 0.95), 0.0, 1.0);

  // Subtle storm whitecaps on open-ocean wave crests
  float whitecap = smoothstep(0.18, 0.42, vWaveHeight + foamNoise * 0.08) * uStormFactor * 0.45 * distFade;

  // Speedboat wake foam ring & turbulent trail when moving on water
  float boatWake = 0.0;
  float speedNorm = clamp(uBoatSpeed / 16.0, 0.0, 1.0);
  if (speedNorm > 0.02) {
    float boatDist = length(xz - uBoatPos);
    float wakeRadius = mix(5.5, 18.0, speedNorm);
    if (boatDist < wakeRadius) {
      float radialFalloff = 1.0 - smoothstep(0.0, wakeRadius, boatDist);
      float ringWave = sin(boatDist * 1.55 - uTime * (6.5 + speedNorm * 5.0) + foamNoise * 1.8);
      float rings = smoothstep(0.05, 0.85, ringWave) * radialFalloff;
      float hullCore = (1.0 - smoothstep(0.0, 3.8, boatDist)) * 0.95;
      boatWake = clamp(max(rings * 0.85, hullCore) * speedNorm, 0.0, 1.0);
    }
  }

  float totalFoam = clamp(shoreFoam + whitecap + boatWake, 0.0, 1.0);
  vec3 foamColor = mix(vec3(0.92, 0.97, 1.0), uSkyColor * 0.65 + vec3(0.28), uNightFactor * 0.75);
  col = mix(col, foamColor, totalFoam * 0.88);

  // Exponential squared atmospheric fog matching Three.js FogExp2
  float fogArg = uFogDensity * viewDist;
  float fogFactor = clamp(1.0 - exp(-fogArg * fogArg), 0.0, 1.0);
  col = mix(col, uFogColor, fogFactor);

  gl_FragColor = vec4(col, 1.0);
}
`;

export interface OceanUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uStormFactor: THREE.IUniform<number>;
  uNightFactor: THREE.IUniform<number>;
  uDeepColor: THREE.IUniform<THREE.Color>;
  uShallowColor: THREE.IUniform<THREE.Color>;
  uSkyColor: THREE.IUniform<THREE.Color>;
  uSunDir: THREE.IUniform<THREE.Vector3>;
  uSunColor: THREE.IUniform<THREE.Color>;
  uSunStrength: THREE.IUniform<number>;
  uFogColor: THREE.IUniform<THREE.Color>;
  uFogDensity: THREE.IUniform<number>;
  uBoatPos: THREE.IUniform<THREE.Vector2>;
  uBoatSpeed: THREE.IUniform<number>;
}

/**
 * Physically-inspired procedural GLSL ocean surface for the Ecuador Pacific coast & Galápagos.
 * Zero texture fetches and zero per-frame allocations for fast mobile WebGL1/WebGL2 rendering.
 */
export class OpenWorldOcean {
  readonly material: THREE.ShaderMaterial;
  private readonly uniforms: OceanUniforms;
  private lastElapsed = -1;

  constructor() {
    this.uniforms = {
      uTime: { value: 0 },
      uStormFactor: { value: 0 },
      uNightFactor: { value: 0 },
      uDeepColor: { value: new THREE.Color(DEEP_PACIFIC_HEX) },
      uShallowColor: { value: new THREE.Color(TROPICAL_TURQUOISE_HEX) },
      uSkyColor: { value: new THREE.Color(0x6fb7f0) },
      uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.35).normalize() },
      uSunColor: { value: new THREE.Color(0xfff4c2) },
      uSunStrength: { value: 1.0 },
      uFogColor: { value: new THREE.Color(0xbcd9f2) },
      uFogDensity: { value: DEFAULT_FOG_DENSITY },
      uBoatPos: { value: new THREE.Vector2(0, 0) },
      uBoatSpeed: { value: 0 },
    };

    this.material = new THREE.ShaderMaterial({
      vertexShader: OCEAN_VERTEX_SHADER,
      fragmentShader: OCEAN_FRAGMENT_SHADER,
      uniforms: this.uniforms,
      fog: false,
      lights: false,
      depthWrite: true,
    });
  }

  /**
   * Updates all ocean shader uniforms in-place with zero per-frame allocations.
   */
  update(
    elapsed: number,
    dayNight: DayNightState,
    boatX: number,
    boatZ: number,
    boatSpeed: number,
    fogDensity = DEFAULT_FOG_DENSITY,
  ): void {
    this.uniforms.uTime.value = elapsed;
    this.uniforms.uNightFactor.value = dayNight.nightFactor;

    const targetStorm = dayNight.raining ? 1.0 : 0.0;
    if (this.lastElapsed < 0 || elapsed < this.lastElapsed) {
      this.uniforms.uStormFactor.value = targetStorm;
    } else {
      const dt = Math.min(elapsed - this.lastElapsed, 0.25);
      const blend = Math.min(1, dt * 1.5);
      this.uniforms.uStormFactor.value += (targetStorm - this.uniforms.uStormFactor.value) * blend;
    }
    this.lastElapsed = elapsed;

    this.uniforms.uSkyColor.value.copy(dayNight.skyColor);
    this.uniforms.uFogColor.value.copy(dayNight.fogColor);
    this.uniforms.uFogDensity.value = fogDensity;

    // Match OpenWorldSky sun/moon azimuth & elevation so ocean sun-path aligns with the sky disc
    const sunAngle = ((dayNight.hour - 6) / 12) * Math.PI;
    const sunSin = Math.sin(sunAngle);
    const sunCos = Math.cos(sunAngle);
    const twilight = Math.exp(-Math.pow(sunSin / 0.28, 2));

    const sunDir = this.uniforms.uSunDir.value;
    const sunColor = this.uniforms.uSunColor.value;
    if (dayNight.nightFactor < 0.65) {
      sunDir.set(sunCos * 0.85, Math.max(0.06, sunSin), 0.35).normalize();
      sunColor.copy(SUN_DAY_COLOR).lerp(SUN_DUSK_COLOR, twilight);
      this.uniforms.uSunStrength.value = dayNight.raining ? 0.3 : 1.0;
    } else {
      sunDir.set(-sunCos * 0.8, Math.max(0.18, -sunSin * 0.85), -0.35).normalize();
      sunColor.copy(MOON_GLINT_COLOR);
      this.uniforms.uSunStrength.value = dayNight.raining ? 0.18 : 0.72;
    }

    this.uniforms.uBoatPos.value.set(boatX, boatZ);
    this.uniforms.uBoatSpeed.value = Math.max(0, boatSpeed);
  }

  dispose(): void {
    this.material.dispose();
  }
}
