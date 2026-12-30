import * as THREE from 'three';
import type { WorldRegion } from './openWorldLayout';

const SKY_RADIUS = 1220;

const VERT = /* glsl */ `
varying vec3 vWorldDir;
void main() {
  vWorldDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAG = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunStrength;
uniform float uTime;
uniform float uCloudCover;
uniform float uWetness;
uniform float uLightning;
uniform float uNightFactor;
varying vec3 vWorldDir;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.17);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

// 5-octave FBM for billowing volumetric cumulus & Andean cloudbanks
float fbm5(vec2 p) {
  float val = 0.0;
  float amp = 0.52;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    val += amp * valueNoise(p);
    p = rot * p * 2.04 + vec2(11.3, 7.1);
    amp *= 0.48;
  }
  return val;
}

void main() {
  vec3 dir = normalize(vWorldDir);
  vec3 sunDir = normalize(uSunDir);
  float h = clamp(dir.y, 0.0, 1.0);

  // Rayleigh-inspired zenith/horizon scattering + warm Mie forward glow
  vec3 skyCol = mix(uHorizon, uZenith, pow(h, 0.48));
  float sunDot = max(dot(dir, sunDir), 0.0);
  float rayleighHorizon = pow(1.0 - h, 4.0) * (1.0 - uNightFactor * 0.72);
  skyCol += mix(uHorizon, uSunColor, 0.45) * rayleighHorizon * 0.24;

  float mieHalo = pow(sunDot, 8.0) * 0.28 + pow(sunDot, 64.0) * 0.24;
  float sunDisc = pow(sunDot, 260.0) * 1.25;
  skyCol += uSunColor * (mieHalo + sunDisc) * uSunStrength;

  // Dual-layer volumetric GLSL cloud system (replaces all legacy sprite/sphere clouds)
  if (dir.y > 0.01) {
    float horizonFade = smoothstep(0.01, 0.18, dir.y);

    // Layer 1: High-altitude wispy Andean cirrus / altostratus veil
    vec2 highUv = dir.xz / (dir.y + 0.30) * 0.78 + vec2(uTime * 0.0085, -uTime * 0.003);
    float highField = fbm5(highUv * vec2(1.35, 0.85));
    float highDensity = smoothstep(0.46 - uCloudCover * 0.16, 0.78, highField);
    vec3 highCol = mix(vec3(0.92, 0.95, 1.0), uSunColor, 0.35);
    highCol = mix(highCol, vec3(0.36, 0.42, 0.50), uWetness * 0.72);
    highCol = mix(highCol, vec3(0.11, 0.16, 0.28), uNightFactor * 0.86);
    skyCol = mix(skyCol, highCol, clamp(highDensity * horizonFade * 0.42, 0.0, 0.55));

    // Layer 2: Abundant billowing volumetric cumulus with 3-step self-shadowing
    vec2 cloudUv = dir.xz / (dir.y + 0.16) * 1.22;
    vec2 drift = vec2(uTime * 0.015, uTime * 0.006);
    vec2 warp = vec2(
      fbm5(cloudUv * 0.75 + drift * 0.65),
      fbm5(cloudUv * 0.75 - drift * 0.48 + vec2(5.2, 1.3))
    );
    float rawDensity = fbm5(cloudUv + warp * 0.58 + drift);
    float billow = fbm5(cloudUv * 2.1 - drift * 0.8 + warp * 0.35) * 0.16;
    float combined = rawDensity + billow - 0.08;
    float threshold = mix(0.50, 0.24, clamp(uCloudCover, 0.0, 1.0));
    float density = smoothstep(threshold, threshold + 0.28, combined);

    // 3-step directional self-shadowing toward sun
    vec2 sunStep = sunDir.xz / max(0.26, sunDir.y + 0.22) * 0.16;
    float dLight1 = fbm5(cloudUv + sunStep + warp * 0.50 + drift);
    float dLight2 = fbm5(cloudUv + sunStep * 2.1 + warp * 0.44 + drift);
    float dLight3 = fbm5(cloudUv + sunStep * 3.4 + warp * 0.36 + drift);
    float shadowOcc = clamp((dLight1 * 0.5 + dLight2 * 0.32 + dLight3 * 0.18 - threshold) * 2.25, 0.0, 1.0);

    // Beer-Lambert light attenuation + forward-scattering silver lining
    float transmittance = exp(-shadowOcc * mix(1.35, 2.85, uWetness));
    float powder = 1.0 - exp(-density * 2.4);
    float silverLining = pow(sunDot, 5.0) * (1.0 - density * 0.45) * (1.0 - uNightFactor * 0.78);

    vec3 litBase = mix(vec3(0.98, 0.99, 1.0), uSunColor, 0.34);
    litBase = mix(litBase, vec3(0.48, 0.54, 0.62), uWetness * 0.76);
    litBase = mix(litBase, vec3(0.16, 0.22, 0.35), uNightFactor * 0.85);

    vec3 shadowBase = mix(vec3(0.50, 0.59, 0.73), vec3(0.20, 0.24, 0.31), uWetness * 0.84);
    shadowBase = mix(shadowBase, vec3(0.05, 0.08, 0.15), uNightFactor * 0.88);

    vec3 cloudCol = mix(shadowBase, litBase, clamp(transmittance * (0.72 + powder * 0.35), 0.0, 1.0));
    cloudCol += uSunColor * silverLining * (0.52 + (1.0 - uWetness) * 0.30);
    // Internal lightning glow during Andean thunderstorms
    cloudCol += vec3(0.84, 0.92, 1.0) * uLightning * (0.55 + (1.0 - transmittance) * 0.45);

    float cloudAlpha = clamp(density * horizonFade * mix(0.90, 0.98, uWetness), 0.0, 0.97);
    skyCol = mix(skyCol, cloudCol, cloudAlpha);
  }

  // Subtle sky-wide sheet lightning glow
  skyCol += vec3(0.82, 0.90, 1.0) * uLightning * 0.22 * (0.35 + h * 0.65);

  gl_FragColor = vec4(skyCol, 1.0);
}
`;

const ZENITH_DAY = new THREE.Color(0x1f64b5);
const ZENITH_DUSK = new THREE.Color(0x2a2f66);
const ZENITH_NIGHT = new THREE.Color(0x040917);
const SUN_DAY = new THREE.Color(0xfff4c2);
const SUN_DUSK = new THREE.Color(0xff7e3f);
const MOON_COL = new THREE.Color(0xcbd5e1);

/**
 * Physically inspired Sky Dome with Rayleigh/Mie scattering, twinkling night stars,
 * and dual-layer volumetric GLSL clouds (high cirrus + abundant region-adaptive cumulus
 * with 3-step self-shadowing, silver lining, storm darkening, and lightning flash).
 */
export class OpenWorldSky {
  readonly group = new THREE.Group();
  private domeMat: THREE.ShaderMaterial;
  private domeGeo: THREE.SphereGeometry;
  private starsMat: THREE.PointsMaterial;
  private starsGeo: THREE.BufferGeometry;
  private stars: THREE.Points;

  private zenithScratch = new THREE.Color();
  private sunScratch = new THREE.Color();
  private cloudTime = 0;

  constructor() {
    this.group.name = 'OpenWorldSky';
    this.domeGeo = new THREE.SphereGeometry(SKY_RADIUS, 32, 20);
    this.domeMat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenith: { value: new THREE.Color(0x1f64b5) },
        uHorizon: { value: new THREE.Color(0xbcd9f2) },
        uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.4).normalize() },
        uSunColor: { value: new THREE.Color(0xfff4c2) },
        uSunStrength: { value: 1.0 },
        uTime: { value: 0 },
        uCloudCover: { value: 0.64 },
        uWetness: { value: 0 },
        uLightning: { value: 0 },
        uNightFactor: { value: 0 },
      },
    });
    const dome = new THREE.Mesh(this.domeGeo, this.domeMat);
    dome.renderOrder = -10;
    dome.frustumCulled = false;

    // 260 crisp night stars on the upper hemisphere
    const count = 260;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = (i * 2.399963) % (Math.PI * 2);
      const y = 0.14 + ((i * 0.6180339) % 0.84);
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      pos[i * 3] = Math.cos(theta) * r * (SKY_RADIUS * 0.94);
      pos[i * 3 + 1] = y * (SKY_RADIUS * 0.94);
      pos[i * 3 + 2] = Math.sin(theta) * r * (SKY_RADIUS * 0.94);
    }
    this.starsGeo = new THREE.BufferGeometry();
    this.starsGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.starsMat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: 5.5,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    this.stars = new THREE.Points(this.starsGeo, this.starsMat);
    this.stars.frustumCulled = false;
    this.stars.visible = false;

    this.group.add(dome, this.stars);
  }

  get uniforms(): THREE.ShaderMaterial['uniforms'] {
    return this.domeMat.uniforms;
  }

  update(
    playerX: number,
    playerZ: number,
    hour: number,
    nightFactor: number,
    horizonColor: THREE.Color,
    raining: boolean,
    dt = 0.016,
    wetness = 0,
    lightning = 0,
    region: WorldRegion = 'sierra',
  ): void {
    this.group.position.set(playerX, 0, playerZ);
    const safeDt = dt > 0 ? Math.min(0.1, dt) : 0;
    this.cloudTime += safeDt * (raining ? 2.1 : 1.0);

    const sunAngle = ((hour - 6) / 12) * Math.PI;
    const sunSin = Math.sin(sunAngle);
    const sunCos = Math.cos(sunAngle);
    const twilight = Math.exp(-Math.pow(sunSin / 0.28, 2));

    this.zenithScratch.copy(ZENITH_DAY).lerp(ZENITH_NIGHT, nightFactor).lerp(ZENITH_DUSK, twilight * 0.55);
    if (raining || wetness > 0.1) {
      this.zenithScratch.lerp(horizonColor, Math.max(raining ? 0.45 : 0, wetness * 0.45));
    }
    (this.domeMat.uniforms.uZenith.value as THREE.Color).copy(this.zenithScratch);
    (this.domeMat.uniforms.uHorizon.value as THREE.Color).copy(horizonColor);

    const sunDir = this.domeMat.uniforms.uSunDir.value as THREE.Vector3;
    if (nightFactor < 0.65) {
      sunDir.set(sunCos * 0.85, Math.max(0.06, sunSin), 0.35).normalize();
      this.sunScratch.copy(SUN_DAY).lerp(SUN_DUSK, twilight);
      this.domeMat.uniforms.uSunStrength.value = raining ? 0.22 : 1.0 - wetness * 0.45;
    } else {
      sunDir.set(-sunCos * 0.8, Math.max(0.18, -sunSin * 0.85), -0.35).normalize();
      this.sunScratch.copy(MOON_COL);
      this.domeMat.uniforms.uSunStrength.value = raining ? 0.12 : 0.65;
    }
    (this.domeMat.uniforms.uSunColor.value as THREE.Color).copy(this.sunScratch);

    // Abundant regional volumetric cloud cover tailored to each Ecuadorian climate zone
    const baseCover =
      region === 'amazonia' ? 0.74 : region === 'sierra' ? 0.64 : region === 'costa' ? 0.56 : 0.46;
    const targetCover = Math.min(0.97, baseCover + (raining ? 0.26 : 0) + wetness * 0.14);
    this.domeMat.uniforms.uTime.value = this.cloudTime;
    this.domeMat.uniforms.uCloudCover.value = targetCover;
    this.domeMat.uniforms.uWetness.value = Math.max(0, Math.min(1, wetness));
    this.domeMat.uniforms.uLightning.value = Math.max(0, Math.min(1, lightning));
    this.domeMat.uniforms.uNightFactor.value = Math.max(0, Math.min(1, nightFactor));

    const starAlpha = raining || wetness > 0.55 ? 0 : Math.max(0, (nightFactor - 0.35) / 0.65) * 0.88;
    this.stars.visible = starAlpha > 0.02;
    this.starsMat.opacity = starAlpha;
  }

  dispose(): void {
    this.domeGeo.dispose();
    this.domeMat.dispose();
    this.starsGeo.dispose();
    this.starsMat.dispose();
    this.group.removeFromParent();
  }
}
