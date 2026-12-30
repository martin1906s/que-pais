import * as THREE from 'three';
import type { WorldRegion } from './openWorldLayout';

const isLowPowerViewport = (): boolean => {
  if (typeof window === 'undefined') return false;
  const narrow = typeof window.innerWidth === 'number' && window.innerWidth < 768;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  return narrow || /Mobi|Android|iPhone|iPad/i.test(ua);
};

const RAIN_VERT = /* glsl */ `
uniform float uTime;
uniform float uWindStrength;
uniform vec3 uOrigin;
uniform vec3 uBoxSize;
attribute float aSpeed;
attribute float aScale;
attribute float aPhase;
varying float vAlpha;
varying float vPhase;

void main() {
  // Cyclic GPU wrapping around camera origin — zero CPU per-frame loop
  vec3 pos = position * uBoxSize;
  pos.y -= uTime * aSpeed;
  pos.x += uTime * 2.4 * uWindStrength;
  pos.z += uTime * 0.55 * uWindStrength;

  vec3 rel = mod(pos - uOrigin + uBoxSize * 0.5, uBoxSize) - uBoxSize * 0.5;
  vec3 worldPos = uOrigin + rel;

  vec4 mvPosition = modelViewMatrix * vec4(worldPos, 1.0);
  float dist = max(1.0, -mvPosition.z);
  gl_PointSize = clamp((aScale * 180.0) / dist, 2.0, 26.0);
  vAlpha = smoothstep(uBoxSize.x * 0.5, uBoxSize.x * 0.12, length(rel.xz));
  vPhase = aPhase;
  gl_Position = projectionMatrix * mvPosition;
}
`;

const RAIN_FRAG = /* glsl */ `
uniform float uRainIntensity;
uniform vec3 uRainColor;
varying float vAlpha;
varying float vPhase;

void main() {
  // Crisp slanted streak inside point sprite quad
  vec2 uv = gl_PointCoord - 0.5;
  uv.x += uv.y * 0.16;
  float w = smoothstep(0.11, 0.015, abs(uv.x));
  float h = smoothstep(0.5, 0.08, abs(uv.y)) * smoothstep(-0.5, 0.35, uv.y);
  float glint = 0.72 + 0.28 * sin(vPhase * 6.28318);
  float alpha = w * h * vAlpha * uRainIntensity * glint;
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(uRainColor, alpha);
}
`;

const MOTE_VERT = /* glsl */ `
uniform float uTime;
uniform float uWindStrength;
uniform vec3 uOrigin;
uniform vec3 uBoxSize;
attribute float aSpeed;
attribute float aScale;
attribute float aPhase;
varying float vTwinkle;
varying float vFade;

void main() {
  vec3 drift = vec3(
    sin(uTime * 0.35 * aSpeed + aPhase * 6.2831) * 1.8 + uTime * 0.65 * uWindStrength,
    sin(uTime * 0.52 * aSpeed + aPhase * 12.56) * 1.1 + uTime * 0.12,
    cos(uTime * 0.28 * aSpeed + aPhase * 9.42) * 1.6
  );
  vec3 rel = mod(position * uBoxSize + drift - uOrigin + uBoxSize * 0.5, uBoxSize) - uBoxSize * 0.5;
  vec3 worldPos = uOrigin + rel;

  vec4 mvPosition = modelViewMatrix * vec4(worldPos, 1.0);
  float dist = max(1.0, -mvPosition.z);
  gl_PointSize = clamp((aScale * 95.0) / dist, 1.5, 11.0);
  vTwinkle = 0.45 + 0.55 * sin(uTime * (1.8 + aSpeed) + aPhase * 18.84);
  vFade = smoothstep(uBoxSize.x * 0.48, uBoxSize.x * 0.1, length(rel.xz));
  gl_Position = projectionMatrix * mvPosition;
}
`;

const MOTE_FRAG = /* glsl */ `
uniform vec3 uMoteColor;
uniform float uMoteOpacity;
varying float vTwinkle;
varying float vFade;

void main() {
  float d = length(gl_PointCoord - 0.5);
  float halo = smoothstep(0.5, 0.04, d);
  float alpha = halo * halo * vTwinkle * vFade * uMoteOpacity;
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(uMoteColor, alpha);
}
`;

const seeded = (i: number, seed: number): number => {
  const s = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return s - Math.floor(s);
};

const MOTE_SIERRA_DAY = new THREE.Color(0xeef4f8);
const MOTE_SIERRA_NIGHT = new THREE.Color(0xb8d4f4);
const MOTE_COSTA = new THREE.Color(0xdcf2ff);
const MOTE_AMAZONIA_DAY = new THREE.Color(0xd9f99d);
const MOTE_AMAZONIA_NIGHT = new THREE.Color(0xfef08a); // fireflies
const MOTE_GALAPAGOS = new THREE.Color(0xfde68a);

/**
 * 100% GPU shader-driven atmospheric particle system:
 * - Layer 1: Cyclic slanted rain streaks around the camera (zero per-frame CPU loop).
 * - Layer 2: Regional bio-atmospheric motes (pollen, sea spray, Amazonian fireflies, mist).
 */
export class GpuWeatherParticles {
  readonly group = new THREE.Group();
  private readonly rainGeo: THREE.BufferGeometry;
  private readonly rainMat: THREE.ShaderMaterial;
  private readonly rainPoints: THREE.Points;

  private readonly moteGeo: THREE.BufferGeometry;
  private readonly moteMat: THREE.ShaderMaterial;
  private readonly motePoints: THREE.Points;

  private rainIntensity = 0;
  private moteOpacity = 0.25;
  private readonly rainColor = new THREE.Color(0xd7ebff);
  private readonly moteColor = new THREE.Color(0xeef4f8);

  constructor() {
    this.group.name = 'GpuWeatherParticles';
    const lowPower = isLowPowerViewport();
    const rainCount = lowPower ? 900 : 1800;
    const moteCount = lowPower ? 220 : 420;

    // Layer 1: GPU Rain
    const rPos = new Float32Array(rainCount * 3);
    const rSpeed = new Float32Array(rainCount);
    const rScale = new Float32Array(rainCount);
    const rPhase = new Float32Array(rainCount);
    for (let i = 0; i < rainCount; i++) {
      rPos[i * 3] = seeded(i, 1.1);
      rPos[i * 3 + 1] = seeded(i, 2.3);
      rPos[i * 3 + 2] = seeded(i, 3.7);
      rSpeed[i] = 20 + seeded(i, 5.1) * 14;
      rScale[i] = 0.85 + seeded(i, 7.3) * 0.75;
      rPhase[i] = seeded(i, 9.9);
    }
    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
    this.rainGeo.setAttribute('aSpeed', new THREE.BufferAttribute(rSpeed, 1));
    this.rainGeo.setAttribute('aScale', new THREE.BufferAttribute(rScale, 1));
    this.rainGeo.setAttribute('aPhase', new THREE.BufferAttribute(rPhase, 1));

    this.rainMat = new THREE.ShaderMaterial({
      vertexShader: RAIN_VERT,
      fragmentShader: RAIN_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uWindStrength: { value: 1.0 },
        uOrigin: { value: new THREE.Vector3() },
        uBoxSize: { value: new THREE.Vector3(52, 26, 52) },
        uRainIntensity: { value: 0 },
        uRainColor: { value: this.rainColor },
      },
    });
    this.rainPoints = new THREE.Points(this.rainGeo, this.rainMat);
    this.rainPoints.frustumCulled = false;
    this.rainPoints.visible = false;

    // Layer 2: GPU Bio-atmospheric Motes
    const mPos = new Float32Array(moteCount * 3);
    const mSpeed = new Float32Array(moteCount);
    const mScale = new Float32Array(moteCount);
    const mPhase = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      mPos[i * 3] = seeded(i, 11.1);
      mPos[i * 3 + 1] = seeded(i, 13.3);
      mPos[i * 3 + 2] = seeded(i, 17.7);
      mSpeed[i] = 0.65 + seeded(i, 19.3) * 1.1;
      mScale[i] = 0.75 + seeded(i, 23.1) * 1.05;
      mPhase[i] = seeded(i, 29.7);
    }
    this.moteGeo = new THREE.BufferGeometry();
    this.moteGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
    this.moteGeo.setAttribute('aSpeed', new THREE.BufferAttribute(mSpeed, 1));
    this.moteGeo.setAttribute('aScale', new THREE.BufferAttribute(mScale, 1));
    this.moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(mPhase, 1));

    this.moteMat = new THREE.ShaderMaterial({
      vertexShader: MOTE_VERT,
      fragmentShader: MOTE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uWindStrength: { value: 1.0 },
        uOrigin: { value: new THREE.Vector3() },
        uBoxSize: { value: new THREE.Vector3(44, 14, 44) },
        uMoteColor: { value: this.moteColor },
        uMoteOpacity: { value: 0.25 },
      },
    });
    this.motePoints = new THREE.Points(this.moteGeo, this.moteMat);
    this.motePoints.frustumCulled = false;

    this.group.add(this.rainPoints, this.motePoints);
  }

  public update(
    dt: number,
    elapsed: number,
    camPos: THREE.Vector3,
    raining: boolean,
    sheltered: boolean,
    nightFactor: number,
    region: WorldRegion,
    windStrength = 1.0,
  ): void {
    const safeDt = dt > 0 ? Math.min(0.1, dt) : 0;

    // Immediately clamp down when indoors/underground so rain never lingers inside structures
    const targetRain = raining && !sheltered ? 0.68 : 0;
    const rate = sheltered ? 28.0 : 5.5;
    this.rainIntensity += (targetRain - this.rainIntensity) * (1 - Math.exp(-safeDt * rate));
    if (sheltered && this.rainIntensity < 0.04) this.rainIntensity = 0;

    this.rainPoints.visible = this.rainIntensity > 0.01 && !sheltered;
    this.rainMat.uniforms.uTime.value = elapsed;
    this.rainMat.uniforms.uWindStrength.value = windStrength;
    (this.rainMat.uniforms.uOrigin.value as THREE.Vector3).set(camPos.x, camPos.y + 4, camPos.z);
    this.rainMat.uniforms.uRainIntensity.value = this.rainIntensity;
    this.rainColor.setRGB(
      0.72 - nightFactor * 0.28,
      0.84 - nightFactor * 0.25,
      1.0 - nightFactor * 0.18,
    );

    // Regional ambient motes / Amazonian fireflies
    let targetMote = sheltered ? 0.06 : 0.26;
    if (region === 'amazonia') {
      this.moteColor.copy(MOTE_AMAZONIA_DAY).lerp(MOTE_AMAZONIA_NIGHT, nightFactor);
      targetMote = sheltered ? 0.04 : 0.32 + nightFactor * 0.42;
    } else if (region === 'costa') {
      this.moteColor.copy(MOTE_COSTA);
      targetMote = sheltered ? 0.04 : raining ? 0.34 : 0.2;
    } else if (region === 'galapagos') {
      this.moteColor.copy(MOTE_GALAPAGOS);
      targetMote = sheltered ? 0.04 : 0.22;
    } else {
      this.moteColor.copy(MOTE_SIERRA_DAY).lerp(MOTE_SIERRA_NIGHT, nightFactor);
      targetMote = sheltered ? 0.05 : raining ? 0.28 : 0.18;
    }
    this.moteOpacity += (targetMote - this.moteOpacity) * (1 - Math.exp(-safeDt * 3.0));
    this.motePoints.visible = this.moteOpacity > 0.02;
    this.moteMat.uniforms.uTime.value = elapsed;
    this.moteMat.uniforms.uWindStrength.value = windStrength;
    (this.moteMat.uniforms.uOrigin.value as THREE.Vector3).set(camPos.x, camPos.y + 1.5, camPos.z);
    this.moteMat.uniforms.uMoteOpacity.value = this.moteOpacity;
  }

  public getRainIntensity(): number {
    return this.rainIntensity;
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  public dispose(): void {
    this.rainGeo.dispose();
    this.rainMat.dispose();
    this.moteGeo.dispose();
    this.moteMat.dispose();
    this.group.removeFromParent();
  }
}
