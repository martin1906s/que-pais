import * as THREE from 'three';
import type { DayNightState } from './openWorldDayNight';
import type { WorldRegion } from './openWorldLayout';
import { setRoadWetness } from './openWorldRoads';

const WETTING_RATE = 1 / 6; // ~6s to soak road
const DRYING_RATE = 1 / 14; // ~14s to dry road

const RAIN_HALF_SPAN = 24;
const RAIN_HEIGHT = 24;
const RAIN_MIN_Y_OFFSET = -4;
const RAIN_WIND_X = 2.6;

const SUN_FLARE_DIST = 260;
const CLOUD_HALF_SPAN = 320;
const LIGHTNING_DECAY_RATE = 8.5; // ~0.35s smooth decay

const SHADOW_FRUSTUM = 38;
const SHADOW_NEAR = 1;
const SHADOW_FAR = 160;
const SHADOW_LIGHT_DIST = 78;

const SUN_COLOR_DAY = new THREE.Color(0xfff3d1);
const SUN_COLOR_TWILIGHT = new THREE.Color(0xff8c42);

const CLOUD_UPPER_DAY = new THREE.Color(0xf4f7fb);
const CLOUD_LOWER_DAY = new THREE.Color(0xdbe5f2);
const CLOUD_UPPER_TWILIGHT = new THREE.Color(0xffa466);
const CLOUD_LOWER_TWILIGHT = new THREE.Color(0xd97352);
const CLOUD_UPPER_RAIN = new THREE.Color(0x556170);
const CLOUD_LOWER_RAIN = new THREE.Color(0x3b4552);
const CLOUD_UPPER_NIGHT = new THREE.Color(0x233352);
const CLOUD_LOWER_NIGHT = new THREE.Color(0x162238);
const LIGHTNING_TINT = new THREE.Color(0xdbeeff);

// Reusable scratch colors for zero per-frame allocations
const _sunColorScratch = new THREE.Color();
const _cloudUpperScratch = new THREE.Color();
const _cloudLowerScratch = new THREE.Color();

interface RegionFogProfile {
  nearScale: number;
  farScale: number;
  densityScale: number;
}

const REGION_FOG: Record<WorldRegion, RegionFogProfile> = {
  sierra: { nearScale: 0.92, farScale: 0.94, densityScale: 1.08 },
  costa: { nearScale: 0.96, farScale: 0.98, densityScale: 1.02 },
  amazonia: { nearScale: 0.72, farScale: 0.74, densityScale: 1.42 },
  galapagos: { nearScale: 1.24, farScale: 1.32, densityScale: 0.72 },
};

const isMobileViewport = (): boolean => {
  if (typeof window === 'undefined') return false;
  const narrow = typeof window.innerWidth === 'number' && window.innerWidth < 768;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  return narrow || /Mobi|Android|iPhone|iPad/i.test(ua);
};

const createRainStreakTexture = (): THREE.CanvasTexture | null => {
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, 'rgba(200, 226, 255, 0)');
    grad.addColorStop(0.25, 'rgba(210, 234, 255, 0.55)');
    grad.addColorStop(0.8, 'rgba(235, 246, 255, 0.92)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

    ctx.fillStyle = grad;
    ctx.fillRect(6, 0, 4, 64);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  } catch {
    return null;
  }
};

const createSunFlareTexture = (): THREE.CanvasTexture | null => {
  if (typeof document === 'undefined') return null;
  try {
    const size = 256;
    const half = size / 2;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Warm radial volumetric glow
    const core = ctx.createRadialGradient(half, half, 0, half, half, half);
    core.addColorStop(0, 'rgba(255, 253, 240, 1)');
    core.addColorStop(0.14, 'rgba(255, 242, 200, 0.82)');
    core.addColorStop(0.36, 'rgba(255, 210, 140, 0.36)');
    core.addColorStop(0.68, 'rgba(255, 175, 95, 0.11)');
    core.addColorStop(1, 'rgba(255, 150, 70, 0)');
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, size, size);

    // Subtle god-ray streaks radiating from solar disc
    ctx.save();
    ctx.translate(half, half);
    const rayCount = 12;
    for (let i = 0; i < rayCount; i++) {
      const angle = (i / rayCount) * Math.PI * 2 + (i % 2) * 0.08;
      const rayLen = half * (i % 3 === 0 ? 0.96 : 0.72);
      const rayWidth = i % 3 === 0 ? 11 : 7;
      ctx.save();
      ctx.rotate(angle);
      const rayGrad = ctx.createLinearGradient(0, 0, rayLen, 0);
      rayGrad.addColorStop(0, 'rgba(255, 245, 210, 0.34)');
      rayGrad.addColorStop(0.45, 'rgba(255, 215, 150, 0.14)');
      rayGrad.addColorStop(1, 'rgba(255, 190, 110, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(0, -rayWidth * 0.35);
      ctx.lineTo(rayLen, 0);
      ctx.lineTo(0, rayWidth * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  } catch {
    return null;
  }
};

const createCloudTexture = (): THREE.CanvasTexture | null => {
  if (typeof document === 'undefined') return null;
  try {
    const w = 256;
    const h = 128;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const puffs: ReadonlyArray<readonly [number, number, number, number]> = [
      [128, 66, 56, 0.78],
      [82, 74, 44, 0.68],
      [174, 74, 46, 0.68],
      [104, 52, 42, 0.72],
      [152, 54, 40, 0.7],
      [54, 82, 32, 0.52],
      [204, 82, 32, 0.52],
      [128, 82, 52, 0.62],
    ];

    for (let i = 0; i < puffs.length; i++) {
      const [px, py, r, alpha] = puffs[i];
      const grad = ctx.createRadialGradient(px, py, r * 0.1, px, py, r);
      grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
      grad.addColorStop(0.55, `rgba(248, 250, 255, ${alpha * 0.55})`);
      grad.addColorStop(1, 'rgba(240, 245, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  } catch {
    return null;
  }
};

/**
 * Generates an offline procedural IBL environment map representing an Andean sky,
 * sun glow, bright horizon haze, and grounded highland terrain bounce.
 */
const buildProceduralIBL = (renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget | null => {
  try {
    if (typeof renderer.getContext !== 'function' || !renderer.getContext()) {
      return null;
    }

    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x7fb4e6);

    const disposables: Array<{ dispose: () => void }> = [];

    // Sky hemisphere dome (upper zenith blue)
    const skyGeo = new THREE.SphereGeometry(20, 16, 12);
    const skyMat = new THREE.MeshBasicMaterial({
      color: 0x5d9ce0,
      side: THREE.BackSide,
    });
    envScene.add(new THREE.Mesh(skyGeo, skyMat));
    disposables.push(skyGeo, skyMat);

    // Warm Andean horizon band
    const horizonGeo = new THREE.CylinderGeometry(18, 18, 8.5, 24, 1, true);
    const horizonMat = new THREE.MeshBasicMaterial({
      color: 0xdbe9f6,
      side: THREE.BackSide,
    });
    const horizonMesh = new THREE.Mesh(horizonGeo, horizonMat);
    horizonMesh.position.y = 1.2;
    envScene.add(horizonMesh);
    disposables.push(horizonGeo, horizonMat);

    // Lower hemisphere highland ground bounce
    const groundGeo = new THREE.CylinderGeometry(18, 18, 14, 24, 1, false);
    const groundMat = new THREE.MeshBasicMaterial({
      color: 0x3b4438,
      side: THREE.BackSide,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.position.y = -10;
    envScene.add(groundMesh);
    disposables.push(groundGeo, groundMat);

    // High-altitude equatorial sun disc for crisp specular reflections
    const sunGeo = new THREE.SphereGeometry(2.6, 12, 8);
    const sunMat = new THREE.MeshBasicMaterial({ color: 0xfff4d6 });
    const sunMesh = new THREE.Mesh(sunGeo, sunMat);
    sunMesh.position.set(10, 11, -8);
    envScene.add(sunMesh);
    disposables.push(sunGeo, sunMat);

    // Soft opposite cloud bounce panel
    const cloudGeo = new THREE.PlaneGeometry(16, 6);
    const cloudMat = new THREE.MeshBasicMaterial({
      color: 0xc9ddf2,
      side: THREE.DoubleSide,
    });
    const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    cloudMesh.position.set(-12, 6, 10);
    cloudMesh.lookAt(0, 0, 0);
    envScene.add(cloudMesh);
    disposables.push(cloudGeo, cloudMat);

    const renderTarget = pmrem.fromScene(envScene, 0.04);

    for (let i = 0; i < disposables.length; i++) {
      disposables[i].dispose();
    }
    pmrem.dispose();

    return renderTarget;
  } catch {
    return null;
  }
};

/**
 * Manages procedural PBR image-based lighting (IBL), ACES Filmic tone mapping,
 * regional/weather atmospheric fog, wet road reflections, and pooled rain particles.
 */
export class OpenWorldAtmosphere {
  private readonly scene: THREE.Scene;
  private readonly renderer?: THREE.WebGLRenderer;

  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private wetness = 0;
  private rainOpacity = 0;
  private lightningFlash = 0;

  private readonly rainCount: number;
  private readonly rainPositions: Float32Array;
  private readonly rainSpeeds: Float32Array;
  private readonly rainGeometry: THREE.BufferGeometry;
  private readonly rainMaterial: THREE.PointsMaterial;
  private readonly rainTexture: THREE.CanvasTexture | null;
  private readonly rainPoints: THREE.Points;

  private readonly sunFlareTexture: THREE.CanvasTexture | null;
  private readonly sunFlareMaterial: THREE.SpriteMaterial;
  private readonly sunFlareSprite: THREE.Sprite;

  private readonly cloudTexture: THREE.CanvasTexture | null;
  private readonly cloudMatUpper: THREE.SpriteMaterial;
  private readonly cloudMatLower: THREE.SpriteMaterial;
  private readonly cloudGroup: THREE.Group;
  private readonly cloudCount: number;
  private readonly cloudSprites: THREE.Sprite[];
  private readonly cloudRelX: Float32Array;
  private readonly cloudY: Float32Array;
  private readonly cloudRelZ: Float32Array;
  private readonly cloudSpeeds: Float32Array;
  private cloudsInitialized = false;

  private baseFogNear: number | null = null;
  private baseFogFar: number | null = null;
  private baseFogDensity: number | null = null;
  private rainInitialized = false;

  constructor(scene: THREE.Scene, renderer?: THREE.WebGLRenderer) {
    this.scene = scene;
    this.renderer = renderer;

    if (renderer) {
      try {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
      } catch {
        // Ignore in mocked/headless renderer environments
      }

      this.envRenderTarget = buildProceduralIBL(renderer);
      if (this.envRenderTarget) {
        scene.environment = this.envRenderTarget.texture;
      }
    }

    // Capture initial fog parameters if present
    this.captureBaseFog(scene.fog);

    // Pooled rain streak particle system
    this.rainCount = isMobileViewport() ? 140 : 320;
    this.rainPositions = new Float32Array(this.rainCount * 3);
    this.rainSpeeds = new Float32Array(this.rainCount);

    for (let i = 0; i < this.rainCount; i++) {
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const s2 = Math.sin(i * 78.233) * 43758.5453;
      const s3 = Math.sin(i * 39.425) * 43758.5453;
      const rx = (s1 - Math.floor(s1)) * 2 - 1;
      const ry = s2 - Math.floor(s2);
      const rz = (s3 - Math.floor(s3)) * 2 - 1;

      this.rainPositions[i * 3] = rx * RAIN_HALF_SPAN;
      this.rainPositions[i * 3 + 1] = RAIN_MIN_Y_OFFSET + ry * RAIN_HEIGHT;
      this.rainPositions[i * 3 + 2] = rz * RAIN_HALF_SPAN;
      this.rainSpeeds[i] = 22 + (i % 9) * 1.4;
    }

    this.rainGeometry = new THREE.BufferGeometry();
    this.rainGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(this.rainPositions, 3),
    );

    this.rainTexture = createRainStreakTexture();
    this.rainMaterial = new THREE.PointsMaterial({
      color: 0xd0e6ff,
      map: this.rainTexture,
      size: 1.35,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });

    this.rainPoints = new THREE.Points(this.rainGeometry, this.rainMaterial);
    this.rainPoints.frustumCulled = false;
    this.rainPoints.visible = false;
    scene.add(this.rainPoints);

    // Volumetric Andean sun flare / god-ray halo
    this.sunFlareTexture = createSunFlareTexture();
    this.sunFlareMaterial = new THREE.SpriteMaterial({
      map: this.sunFlareTexture,
      color: 0xfff3d1,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    this.sunFlareSprite = new THREE.Sprite(this.sunFlareMaterial);
    this.sunFlareSprite.scale.set(110, 110, 1);
    this.sunFlareSprite.frustumCulled = false;
    scene.add(this.sunFlareSprite);

    // Pooled multi-layer drifting volumetric clouds
    this.cloudTexture = createCloudTexture();
    this.cloudMatUpper = new THREE.SpriteMaterial({
      map: this.cloudTexture,
      color: 0xf4f7fb,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      fog: false,
    });
    this.cloudMatLower = new THREE.SpriteMaterial({
      map: this.cloudTexture,
      color: 0xdbe5f2,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      fog: false,
    });
    this.cloudGroup = new THREE.Group();
    this.cloudCount = isMobileViewport() ? 10 : 18;
    this.cloudSprites = [];
    this.cloudRelX = new Float32Array(this.cloudCount);
    this.cloudY = new Float32Array(this.cloudCount);
    this.cloudRelZ = new Float32Array(this.cloudCount);
    this.cloudSpeeds = new Float32Array(this.cloudCount);

    for (let i = 0; i < this.cloudCount; i++) {
      const h1 = Math.sin(i * 41.231 + 1.7) * 43758.5453;
      const h2 = Math.sin(i * 93.719 + 4.3) * 43758.5453;
      const h3 = Math.sin(i * 27.613 + 9.1) * 43758.5453;
      const u1 = h1 - Math.floor(h1);
      const u2 = h2 - Math.floor(h2);
      const u3 = h3 - Math.floor(h3);

      const upperLayer = i % 2 === 0;
      const rx = (u1 * 2 - 1) * CLOUD_HALF_SPAN;
      const rz = (u2 * 2 - 1) * CLOUD_HALF_SPAN;
      const y = upperLayer ? 158 + u3 * 17 : 140 + u3 * 16;

      this.cloudRelX[i] = rx;
      this.cloudY[i] = y;
      this.cloudRelZ[i] = rz;
      this.cloudSpeeds[i] = (upperLayer ? 2.6 : 1.7) + u3 * 1.4;

      const sprite = new THREE.Sprite(upperLayer ? this.cloudMatUpper : this.cloudMatLower);
      const scaleW = (upperLayer ? 96 : 82) + u3 * 48;
      const scaleH = scaleW * (0.42 + u1 * 0.14);
      sprite.scale.set(scaleW, scaleH, 1);
      sprite.position.set(rx, y, rz);
      sprite.frustumCulled = true;
      this.cloudSprites.push(sprite);
      this.cloudGroup.add(sprite);
    }
    scene.add(this.cloudGroup);
  }

  /**
   * Triggers a brief atmospheric lightning flash across sky and clouds (~0.35s decay).
   */
  public triggerLightningFlash(): void {
    this.lightningFlash = 1;
  }

  private captureBaseFog(fog: THREE.Fog | THREE.FogExp2 | null): void {
    if (!fog) return;
    if (fog instanceof THREE.Fog && this.baseFogNear === null) {
      this.baseFogNear = fog.near;
      this.baseFogFar = fog.far;
    } else if (fog instanceof THREE.FogExp2 && this.baseFogDensity === null) {
      this.baseFogDensity = fog.density;
    }
  }

  /**
   * Per-frame atmosphere update with zero heap allocations.
   */
  public update(
    dt: number,
    dayNight: DayNightState,
    region: WorldRegion,
    camPos: THREE.Vector3,
    roadMesh: THREE.Mesh | null,
    inSubway = false,
  ): void {
    const safeDt = dt > 0 ? (dt < 0.1 ? dt : 0.1) : 0;

    // 0. Smooth lightning flash decay (~0.35s)
    if (this.lightningFlash > 0) {
      this.lightningFlash *= Math.exp(-safeDt * LIGHTNING_DECAY_RATE);
      if (this.lightningFlash < 0.005) {
        this.lightningFlash = 0;
      }
    }

    // 1. Smooth road wetness interpolation (~6s wet, ~14s dry)
    if (dayNight.raining) {
      this.wetness = Math.min(1, this.wetness + safeDt * WETTING_RATE);
    } else {
      this.wetness = Math.max(0, this.wetness - safeDt * DRYING_RATE);
    }
    setRoadWetness(roadMesh, this.wetness);

    // 2. Human eye adaptation (exposure) & IBL intensity by time of day, rain, and subway
    const sunAngle = ((dayNight.hour - 6) / 12) * Math.PI;
    const sunSin = Math.sin(sunAngle);
    const sunCos = Math.cos(sunAngle);
    const twilight = Math.exp(-((sunSin / 0.28) * (sunSin / 0.28)));

    if (this.renderer) {
      let targetExposure: number;
      if (inSubway) {
        targetExposure = 1.32;
      } else {
        const dayNightExposure =
          THREE.MathUtils.lerp(1.06, 0.95, dayNight.nightFactor) + twilight * 0.08;
        targetExposure = THREE.MathUtils.lerp(
          dayNightExposure,
          0.96,
          this.wetness,
        );
        targetExposure += this.lightningFlash * 0.35;
      }
      const adaptSpeed = this.lightningFlash > 0.05 && !inSubway ? 18 : inSubway ? 2.4 : 2.8;
      const blend = 1 - Math.exp(-safeDt * adaptSpeed);
      this.renderer.toneMappingExposure = THREE.MathUtils.lerp(
        this.renderer.toneMappingExposure,
        targetExposure,
        blend,
      );
    }

    if ('environmentIntensity' in this.scene) {
      const baseEnv = THREE.MathUtils.lerp(1.0, 0.28, dayNight.nightFactor);
      const flashBoost = inSubway ? 0 : this.lightningFlash * 0.9;
      this.scene.environmentIntensity = baseEnv + this.wetness * 0.12 + flashBoost;
    }

    if (
      !inSubway &&
      this.lightningFlash > 0.005 &&
      this.scene.background instanceof THREE.Color
    ) {
      this.scene.background.lerp(LIGHTNING_TINT, this.lightningFlash * 0.55);
    }

    // 2b. Volumetric Andean sun flare / god-ray halo
    const sunVis =
      THREE.MathUtils.clamp((sunSin + 0.12) / 0.35, 0, 1) *
      (1 - dayNight.nightFactor * 0.95) *
      (1 - this.wetness * 0.85) *
      (inSubway ? 0 : 1);
    const flareOpacity = THREE.MathUtils.clamp(
      sunVis * (0.78 + twilight * 0.32),
      0,
      1,
    );
    this.sunFlareSprite.visible = flareOpacity > 0.01;
    if (this.sunFlareSprite.visible) {
      const dx = sunCos;
      const dy = Math.max(-0.12, sunSin * 0.84 + Math.max(0, dayNight.sunElevation) * 0.2);
      const dz = -0.32;
      const invLen = 1 / Math.hypot(dx, dy, dz);
      this.sunFlareSprite.position.set(
        camPos.x + dx * invLen * SUN_FLARE_DIST,
        camPos.y + dy * invLen * SUN_FLARE_DIST,
        camPos.z + dz * invLen * SUN_FLARE_DIST,
      );
      _sunColorScratch.copy(SUN_COLOR_DAY).lerp(SUN_COLOR_TWILIGHT, twilight * 0.85);
      this.sunFlareMaterial.color.copy(_sunColorScratch);
      this.sunFlareMaterial.opacity = flareOpacity;
      const flareScale = 98 + twilight * 44;
      this.sunFlareSprite.scale.set(flareScale, flareScale, 1);
    }

    // 2c. Drifting multi-layer volumetric clouds
    this.cloudGroup.visible = !inSubway;
    if (this.cloudGroup.visible) {
      _cloudUpperScratch
        .copy(CLOUD_UPPER_DAY)
        .lerp(CLOUD_UPPER_TWILIGHT, twilight * 0.75)
        .lerp(CLOUD_UPPER_RAIN, this.wetness * 0.85)
        .lerp(CLOUD_UPPER_NIGHT, dayNight.nightFactor * 0.88);
      _cloudLowerScratch
        .copy(CLOUD_LOWER_DAY)
        .lerp(CLOUD_LOWER_TWILIGHT, twilight * 0.78)
        .lerp(CLOUD_LOWER_RAIN, this.wetness * 0.88)
        .lerp(CLOUD_LOWER_NIGHT, dayNight.nightFactor * 0.9);

      if (this.lightningFlash > 0.005) {
        _cloudUpperScratch.lerp(LIGHTNING_TINT, this.lightningFlash * 0.85);
        _cloudLowerScratch.lerp(LIGHTNING_TINT, this.lightningFlash * 0.75);
      }

      this.cloudMatUpper.color.copy(_cloudUpperScratch);
      this.cloudMatLower.color.copy(_cloudLowerScratch);
      const nightCloudFade = 1 - dayNight.nightFactor * 0.45;
      const rainCloudBoost = 1 + this.wetness * 0.35;
      this.cloudMatUpper.opacity = Math.min(
        0.88,
        0.52 * nightCloudFade * rainCloudBoost + this.lightningFlash * 0.22,
      );
      this.cloudMatLower.opacity = Math.min(
        0.82,
        0.4 * nightCloudFade * rainCloudBoost + this.lightningFlash * 0.18,
      );

      const cloudSpan = CLOUD_HALF_SPAN * 2;
      const minCX = camPos.x - CLOUD_HALF_SPAN;
      const maxCX = camPos.x + CLOUD_HALF_SPAN;
      const minCZ = camPos.z - CLOUD_HALF_SPAN;
      const maxCZ = camPos.z + CLOUD_HALF_SPAN;

      if (!this.cloudsInitialized) {
        for (let i = 0; i < this.cloudCount; i++) {
          const sprite = this.cloudSprites[i];
          sprite.position.set(
            camPos.x + this.cloudRelX[i],
            this.cloudY[i],
            camPos.z + this.cloudRelZ[i],
          );
        }
        this.cloudsInitialized = true;
      } else {
        for (let i = 0; i < this.cloudCount; i++) {
          const sprite = this.cloudSprites[i];
          const spd = this.cloudSpeeds[i];
          let cx = sprite.position.x + spd * safeDt;
          let cz = sprite.position.z + spd * 0.25 * safeDt;

          if (cx < minCX) {
            cx += Math.ceil((minCX - cx) / cloudSpan) * cloudSpan;
          } else if (cx > maxCX) {
            cx -= Math.ceil((cx - maxCX) / cloudSpan) * cloudSpan;
          }

          if (cz < minCZ) {
            cz += Math.ceil((minCZ - cz) / cloudSpan) * cloudSpan;
          } else if (cz > maxCZ) {
            cz -= Math.ceil((cz - maxCZ) / cloudSpan) * cloudSpan;
          }

          sprite.position.x = cx;
          sprite.position.y = this.cloudY[i];
          sprite.position.z = cz;
        }
      }
    }

    // 3. Regional & weather fog modulation
    const fog = this.scene.fog;
    if (fog) {
      this.captureBaseFog(fog);
      const profile = REGION_FOG[region] ?? REGION_FOG.sierra;

      // Andean morning mist between 05:30 and 09:30
      let mistFactor = 0;
      if (region === 'sierra' && dayNight.hour >= 5.5 && dayNight.hour <= 9.5) {
        mistFactor = Math.sin(((dayNight.hour - 5.5) / 4) * Math.PI) * 0.25;
      }

      const weatherTighten = 1 - this.wetness * 0.32 - mistFactor;
      const fogBlend = 1 - Math.exp(-safeDt * 1.8);

      if (fog instanceof THREE.Fog && this.baseFogNear !== null && this.baseFogFar !== null) {
        const targetNear = Math.max(8, this.baseFogNear * profile.nearScale * weatherTighten);
        const targetFar = Math.max(targetNear + 40, this.baseFogFar * profile.farScale * weatherTighten);
        fog.near = THREE.MathUtils.lerp(fog.near, targetNear, fogBlend);
        fog.far = THREE.MathUtils.lerp(fog.far, targetFar, fogBlend);
      } else if (fog instanceof THREE.FogExp2 && this.baseFogDensity !== null) {
        const rainBoost = 1 + this.wetness * 0.55 + mistFactor * 0.8;
        const targetDensity = this.baseFogDensity * profile.densityScale * rainBoost;
        fog.density = THREE.MathUtils.lerp(fog.density, targetDensity, fogBlend);
      }
    }

    // 4. Pooled rain streaks around camera
    const targetRainOpacity = dayNight.raining ? 0.62 : 0;
    this.rainOpacity = THREE.MathUtils.lerp(
      this.rainOpacity,
      targetRainOpacity,
      1 - Math.exp(-safeDt * 4.5),
    );

    const showRain = this.rainOpacity > 0.01;
    this.rainPoints.visible = showRain;
    if (!showRain) {
      this.rainInitialized = false;
      return;
    }

    this.rainMaterial.opacity = this.rainOpacity;

    const minX = camPos.x - RAIN_HALF_SPAN;
    const maxX = camPos.x + RAIN_HALF_SPAN;
    const minZ = camPos.z - RAIN_HALF_SPAN;
    const maxZ = camPos.z + RAIN_HALF_SPAN;
    const minY = camPos.y + RAIN_MIN_Y_OFFSET;
    const maxY = minY + RAIN_HEIGHT;
    const span = RAIN_HALF_SPAN * 2;

    const positions = this.rainPositions;
    const speeds = this.rainSpeeds;

    if (!this.rainInitialized) {
      for (let i = 0; i < this.rainCount; i++) {
        const idx = i * 3;
        const s1 = Math.sin(i * 12.9898) * 43758.5453;
        const s2 = Math.sin(i * 78.233) * 43758.5453;
        const s3 = Math.sin(i * 39.425) * 43758.5453;
        positions[idx] = minX + (s1 - Math.floor(s1)) * span;
        positions[idx + 1] = minY + (s2 - Math.floor(s2)) * RAIN_HEIGHT;
        positions[idx + 2] = minZ + (s3 - Math.floor(s3)) * span;
      }
      this.rainInitialized = true;
    } else {
      const windDx = RAIN_WIND_X * safeDt;
      for (let i = 0; i < this.rainCount; i++) {
        const idx = i * 3;
        let x = positions[idx] + windDx;
        let y = positions[idx + 1] - speeds[i] * safeDt;
        let z = positions[idx + 2];

        if (y < minY) {
          y = maxY - ((minY - y) % RAIN_HEIGHT);
        } else if (y > maxY) {
          y = minY + ((y - maxY) % RAIN_HEIGHT);
        }

        if (x < minX) {
          x += Math.ceil((minX - x) / span) * span;
        } else if (x > maxX) {
          x -= Math.ceil((x - maxX) / span) * span;
        }

        if (z < minZ) {
          z += Math.ceil((minZ - z) / span) * span;
        } else if (z > maxZ) {
          z -= Math.ceil((z - maxZ) / span) * span;
        }

        positions[idx] = x;
        positions[idx + 1] = y;
        positions[idx + 2] = z;
      }
    }

    const posAttr = this.rainGeometry.getAttribute('position') as THREE.BufferAttribute;
    posAttr.needsUpdate = true;
  }

  /**
   * Moves the directional sun light along the real solar arc and snaps its target
   * to texel-aligned world increments around (px, py, pz) for shimmer-free shadows.
   * Zero per-frame heap allocations.
   */
  public updateSunShadow(
    keyLight: THREE.DirectionalLight,
    px: number,
    py: number,
    pz: number,
    dayNight: DayNightState,
  ): void {
    const cam = keyLight.shadow.camera;
    if (
      cam.left !== -SHADOW_FRUSTUM ||
      cam.right !== SHADOW_FRUSTUM ||
      cam.top !== SHADOW_FRUSTUM ||
      cam.bottom !== -SHADOW_FRUSTUM ||
      cam.near !== SHADOW_NEAR ||
      cam.far !== SHADOW_FAR
    ) {
      cam.left = -SHADOW_FRUSTUM;
      cam.right = SHADOW_FRUSTUM;
      cam.top = SHADOW_FRUSTUM;
      cam.bottom = -SHADOW_FRUSTUM;
      cam.near = SHADOW_NEAR;
      cam.far = SHADOW_FAR;
      cam.updateProjectionMatrix();
    }

    const mapSize = keyLight.shadow.mapSize.width > 0 ? keyLight.shadow.mapSize.width : 1024;
    const snap = (2 * SHADOW_FRUSTUM) / mapSize;
    const tx = Math.round(px / snap) * snap;
    const ty = Math.round(py / snap) * snap;
    const tz = Math.round(pz / snap) * snap;

    // Real solar arc: low & long shadows at dawn (6:00) / dusk (18:00), tight overhead at noon (12:00)
    const sunAngle = ((dayNight.hour - 6) / 12) * Math.PI;
    const sunCos = Math.cos(sunAngle);
    const elev = Math.max(0.18, dayNight.sunElevation);
    const dirZ = -0.32;
    const invLen = 1 / Math.hypot(sunCos, elev, dirZ);

    keyLight.target.position.set(tx, ty, tz);
    keyLight.target.updateMatrixWorld();
    keyLight.position.set(
      tx + sunCos * invLen * SHADOW_LIGHT_DIST,
      ty + elev * invLen * SHADOW_LIGHT_DIST,
      tz + dirZ * invLen * SHADOW_LIGHT_DIST,
    );
  }

  public getWetness(): number {
    return this.wetness;
  }

  public dispose(): void {
    if (this.envRenderTarget) {
      if (this.scene.environment === this.envRenderTarget.texture) {
        this.scene.environment = null;
      }
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }

    this.scene.remove(this.rainPoints);
    this.rainGeometry.dispose();
    this.rainMaterial.dispose();
    if (this.rainTexture) {
      this.rainTexture.dispose();
    }

    this.scene.remove(this.sunFlareSprite);
    this.sunFlareMaterial.dispose();
    if (this.sunFlareTexture) {
      this.sunFlareTexture.dispose();
    }

    this.scene.remove(this.cloudGroup);
    this.cloudMatUpper.dispose();
    this.cloudMatLower.dispose();
    if (this.cloudTexture) {
      this.cloudTexture.dispose();
    }
  }
}
