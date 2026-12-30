import * as THREE from 'three';
import type { DayNightState } from './openWorldDayNight';
import { WORLD_VENUES } from './openWorldLayout';
import { isInsideCasaMuseo } from './casaMuseoMesh';
import { SEA_LEVEL, terrainHeight } from './openWorldTerrain';
import { isInsideMetroCutout, isNearMetroStation } from './openWorldTransit';

const PUDDLE_VERT = /* glsl */ `
varying vec2 vLocalUv;
varying vec3 vWorldPos;

void main() {
  vLocalUv = position.xz;
  vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorldPos = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const PUDDLE_FRAG = /* glsl */ `
uniform float uTime;
uniform float uWetness;
uniform float uRaining;
uniform vec3 uSkyColor;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform vec3 uCamPos;
uniform float uNightFactor;
varying vec2 vLocalUv;
varying vec3 vWorldPos;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float rippleCell(vec2 p, float t, float seed) {
  vec2 cell = floor(p);
  vec2 f = fract(p) - 0.5;
  float h = hash21(cell + seed);
  float phase = fract(t * (0.85 + h * 0.4) + h * 6.2831);
  float dist = length(f);
  float ring = smoothstep(0.06, 0.0, abs(dist - phase * 0.42));
  return ring * (1.0 - phase) * (1.0 - phase);
}

void main() {
  // Organic radial edge contracts smoothly as puddle evaporates
  float radial = length(vLocalUv);
  float maxR = mix(0.25, 1.0, smoothstep(0.06, 0.72, uWetness));
  float edge = smoothstep(maxR, maxR - 0.24, radial);
  float alpha = edge * smoothstep(0.04, 0.35, uWetness) * 0.86;
  if (alpha < 0.02) discard;

  // Staggered animated raindrop ripple cells + subtle wind capillary waves
  vec2 wp = vWorldPos.xz;
  float wind = sin(wp.x * 2.7 + uTime * 2.1) * cos(wp.y * 2.3 - uTime * 1.7) * 0.035;
  float r1 = rippleCell(wp * 0.9, uTime, 1.3);
  float r2 = rippleCell(wp * 1.35 + vec2(3.7, 1.9), uTime * 1.12, 7.1);
  float r3 = rippleCell(wp * 0.65 - vec2(2.1, 4.3), uTime * 0.92, 13.7);
  float ripples = (r1 + r2 + r3) * uRaining;

  vec3 viewDir = normalize(uCamPos - vWorldPos);
  vec3 normal = normalize(vec3(
    dFdx(ripples * 0.22 + wind),
    1.0,
    dFdy(ripples * 0.22 + wind)
  ));

  // Schlick Fresnel sky/sun reflection over dark wet asphalt base
  float ndv = max(dot(normal, viewDir), 0.0);
  float fresnel = 0.08 + 0.92 * pow(1.0 - ndv, 4.0);
  vec3 reflectDir = reflect(-viewDir, normal);
  float spec = pow(max(dot(reflectDir, normalize(uSunDir)), 0.0), 48.0) * (1.0 - uNightFactor * 0.65);

  vec3 deepTint = mix(vec3(0.09, 0.12, 0.16), vec3(0.03, 0.04, 0.07), uNightFactor);
  vec3 col = mix(deepTint, uSkyColor, clamp(fresnel * 0.95, 0.15, 0.92));
  col += uSunColor * spec * 1.25;
  col += vec3(0.85, 0.93, 1.0) * ripples * (0.28 + 0.22 * (1.0 - uNightFactor));

  gl_FragColor = vec4(col, alpha);
}
`;

export interface PuddleSpot {
  x: number;
  y: number;
  z: number;
  rx: number;
  rz: number;
  yaw: number;
}

/**
 * Generates a 28-vertex organic puddle contour using multi-harmonic radial modulation
 * (avoids flat circular discs).
 */
function createOrganicPuddleGeometry(): THREE.BufferGeometry {
  const segments = 28;
  const positions = new Float32Array((segments + 1) * 3);
  const indices: number[] = [];

  positions[0] = 0;
  positions[1] = 0;
  positions[2] = 0;

  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const contour =
      0.82 +
      0.11 * Math.sin(a * 2 + 0.4) +
      0.07 * Math.cos(a * 3 - 1.1) +
      0.05 * Math.sin(a * 5 + 2.3);
    positions[(i + 1) * 3] = Math.cos(a) * contour;
    positions[(i + 1) * 3 + 1] = 0;
    positions[(i + 1) * 3 + 2] = Math.sin(a) * contour;
  }

  for (let i = 0; i < segments; i++) {
    const next = ((i + 1) % segments) + 1;
    indices.push(0, next, i + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

const seedRand = (i: number, s: number): number => {
  const v = Math.sin(i * 41.231 + s * 91.771) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * Dynamic weather-driven reflective GLSL water puddles across Plaza Grande, Quito avenues,
 * Costa roads, and major venue plazas. Supports expansion/evaporation, animated raindrop
 * ripples, Schlick Fresnel reflections, and gameplay hydroplane queries.
 */
export class WeatherPuddles {
  readonly group = new THREE.Group();
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly mesh: THREE.InstancedMesh;
  private readonly spots: PuddleSpot[] = [];

  private wetness = 0;
  private readonly skyScratch = new THREE.Color(0x9bc4e8);
  private readonly sunScratch = new THREE.Color(0xfff4d6);
  private readonly sunDirScratch = new THREE.Vector3(0.4, 0.7, -0.3).normalize();

  constructor() {
    this.group.name = 'WeatherPuddles';
    this.geometry = createOrganicPuddleGeometry();

    // Curated hero puddles around Plaza Grande & Quito avenues + regional plazas
    const candidates: Array<{ x: number; z: number; rx: number; rz: number }> = [
      { x: -11, z: 6, rx: 3.1, rz: 2.2 },
      { x: 12, z: 14, rx: 2.8, rz: 2.0 },
      { x: -8, z: 22, rx: 3.6, rz: 2.4 },
      { x: 16, z: -2, rx: 2.7, rz: 2.1 },
      { x: -18, z: 32, rx: 3.4, rz: 2.6 },
      { x: 4, z: 38, rx: 3.2, rz: 2.3 },
      { x: -24, z: -12, rx: 2.9, rz: 2.1 },
      { x: 26, z: 18, rx: 3.5, rz: 2.5 },
      { x: -46, z: 24, rx: 3.8, rz: 2.6 },
      { x: 34, z: -28, rx: 3.1, rz: 2.4 },
      { x: -16, z: -48, rx: 3.3, rz: 2.2 },
      { x: 10, z: 62, rx: 3.5, rz: 2.7 },
    ];

    // Add organic puddles near key venues across Sierra, Costa, Amazonía & Galápagos
    for (let i = 0; i < WORLD_VENUES.length; i++) {
      const v = WORLD_VENUES[i];
      for (let k = 0; k < 2; k++) {
        const ang = seedRand(i * 3 + k, 1.7) * Math.PI * 2;
        const dist = 16 + seedRand(i * 3 + k, 4.3) * 26;
        candidates.push({
          x: v.x + Math.cos(ang) * dist,
          z: v.z + Math.sin(ang) * dist,
          rx: 2.2 + seedRand(i * 3 + k, 7.1) * 1.9,
          rz: 1.7 + seedRand(i * 3 + k, 9.5) * 1.5,
        });
      }
    }

    // Filter out Metro cutouts, station portals, Casa Museo interior, and open ocean
    for (let i = 0; i < candidates.length && this.spots.length < 48; i++) {
      const c = candidates[i];
      if (isInsideMetroCutout(c.x, c.z)) continue;
      if (isNearMetroStation(c.x, c.z, 10)) continue;
      if (isInsideCasaMuseo(c.x, c.z)) continue;
      const h = terrainHeight(c.x, c.z);
      if (h < SEA_LEVEL + 0.3) continue;
      this.spots.push({
        x: c.x,
        y: h + 0.035,
        z: c.z,
        rx: c.rx,
        rz: c.rz,
        yaw: seedRand(i, 12.7) * Math.PI * 2,
      });
    }

    this.material = new THREE.ShaderMaterial({
      vertexShader: PUDDLE_VERT,
      fragmentShader: PUDDLE_FRAG,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: {
        uTime: { value: 0 },
        uWetness: { value: 0 },
        uRaining: { value: 0 },
        uSkyColor: { value: this.skyScratch },
        uSunColor: { value: this.sunScratch },
        uSunDir: { value: this.sunDirScratch },
        uCamPos: { value: new THREE.Vector3() },
        uNightFactor: { value: 0 },
      },
    });

    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, Math.max(1, this.spots.length));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < this.spots.length; i++) {
      const p = this.spots[i];
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.yaw, 0);
      dummy.scale.set(p.rx, 1, p.rz);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.visible = false;
    this.group.add(this.mesh);
  }

  /**
   * Returns true if world coordinate `(x, z)` is currently submerged in an active puddle.
   */
  public isInPuddle(x: number, z: number): boolean {
    if (this.wetness < 0.22) return false;
    const expand = 0.25 + 0.75 * Math.min(1, (this.wetness - 0.06) / 0.66);
    for (let i = 0; i < this.spots.length; i++) {
      const p = this.spots[i];
      const dx = x - p.x;
      const dz = z - p.z;
      const cosY = Math.cos(-p.yaw);
      const sinY = Math.sin(-p.yaw);
      const lx = (dx * cosY - dz * sinY) / (p.rx * expand);
      const lz = (dx * sinY + dz * cosY) / (p.rz * expand);
      if (lx * lx + lz * lz <= 0.85) return true;
    }
    return false;
  }

  public getWetness(): number {
    return this.wetness;
  }

  public getPuddleCount(): number {
    return this.spots.length;
  }

  public getFirstSpot(): PuddleSpot | null {
    return this.spots[0] ?? null;
  }

  public update(
    _dt: number,
    elapsed: number,
    wetness: number,
    dayNight: DayNightState,
    camPos: THREE.Vector3,
  ): void {
    this.wetness = Math.max(0, Math.min(1, wetness));
    this.mesh.visible = this.wetness > 0.03 && this.spots.length > 0;
    if (!this.mesh.visible) return;

    const sunAngle = ((dayNight.hour - 6) / 12) * Math.PI;
    const sunSin = Math.sin(sunAngle);
    const sunCos = Math.cos(sunAngle);
    const twilight = Math.exp(-Math.pow(sunSin / 0.28, 2));

    this.skyScratch.copy(dayNight.fogColor);
    this.sunScratch.setHex(0xfff4d6).lerp(new THREE.Color(0xff914d), twilight * 0.75);
    this.sunDirScratch.set(sunCos * 0.85, Math.max(0.18, sunSin), -0.32).normalize();

    this.material.uniforms.uTime.value = elapsed;
    this.material.uniforms.uWetness.value = this.wetness;
    this.material.uniforms.uRaining.value = dayNight.raining ? 1.0 : 0.0;
    this.material.uniforms.uNightFactor.value = dayNight.nightFactor;
    (this.material.uniforms.uCamPos.value as THREE.Vector3).copy(camPos);
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.group.removeFromParent();
  }
}
